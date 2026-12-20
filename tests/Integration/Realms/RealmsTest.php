<?php

namespace Pterodactyl\Tests\Integration\Realms;

use Mockery\MockInterface;
use Pterodactyl\Models\Egg;
use Pterodactyl\Models\Nest;
use Pterodactyl\Models\Subuser;
use Pterodactyl\Models\User;
use Pterodactyl\Models\Server;
use Pterodactyl\Models\Permission;
use Illuminate\Support\Facades\Cache;
use Pterodactyl\Tests\Integration\IntegrationTestCase;
use Pterodactyl\Repositories\Wings\DaemonPowerRepository;
use Pterodactyl\Repositories\Wings\DaemonServerRepository;
use Pterodactyl\Tests\Traits\Integration\CreatesTestModels;

/** The Realms API of the mod, and what the web panel does for it. */
class RealmsTest extends IntegrationTestCase
{
    use CreatesTestModels;

    private MockInterface $power;

    private Egg $egg;

    public function setUp(): void
    {
        parent::setUp();

        Cache::flush();
        $nest = Nest::factory()->create();
        $this->egg = Egg::factory()->create([
            'nest_id' => $nest->id, 'name' => 'Java', 'author' => 'test@example.com', 'docker_images' => ['Java 21' => 'ghcr.io/example/java_21'],
            'config_stop' => '^C', 'config_startup' => '{}', 'config_logs' => '{}', 'config_files' => '{}',
        ]);
        $daemon = \Mockery::mock(DaemonServerRepository::class);
        $daemon->shouldReceive('setServer')->andReturnSelf();
        $daemon->shouldReceive('getDetails')->andReturn(['state' => 'running']);
        $this->swap(DaemonServerRepository::class, $daemon);

        $this->power = \Mockery::mock(DaemonPowerRepository::class);
        $this->power->shouldReceive('setServer')->andReturnSelf();
        $this->swap(DaemonPowerRepository::class, $this->power);
    }

    private function server(User $owner): Server
    {
        return $this->createServerModel(['owner_id' => $owner->id, 'egg_id' => $this->egg->id, 'nest_id' => $this->egg->nest_id]);
    }

    /** @return array{User, Server} */
    private function account(): array
    {
        $user = User::factory()->create();

        return [$user, $this->server($user)];
    }

    /** Signs a game in the way the mod does, and gives the headers of its requests. */
    private function signIn(User $user): array
    {
        $start = $this->postJson('/api/realms/auth/start', ['client_name' => 'Test game'])->assertOk()->json();
        $this->assertStringContainsString('/account/realms/link?code=' . $start['user_code'], $start['verification_url']);
        $this->postJson('/api/realms/auth/token', ['device_code' => $start['device_code']])->assertStatus(202);

        $this->actingAs($user)->getJson('/api/client/realms/device/' . $start['user_code'])->assertOk()->assertJsonPath('client', 'Test game');
        $this->actingAs($user)->postJson('/api/client/realms/device', ['code' => $start['user_code'], 'approve' => true])->assertNoContent();

        $token = $this->postJson('/api/realms/auth/token', ['device_code' => $start['device_code']])->assertOk()->json('session_token');
        // The token is given out once.
        $this->postJson('/api/realms/auth/token', ['device_code' => $start['device_code']])->assertStatus(410);
        $this->app['auth']->forgetGuards();

        return ['Authorization' => "Bearer $token"];
    }

    public function testSignInAndOut(): void
    {
        $user = User::factory()->create();
        $headers = $this->signIn($user);

        $this->getJson('/api/realms/me', $headers)->assertOk()->assertJsonPath('username', $user->username);
        $this->getJson('/api/realms/me')->assertUnauthorized();
        $this->getJson('/api/realms/me', ['Authorization' => 'Bearer nope'])->assertUnauthorized();

        $this->postJson('/api/realms/auth/logout', [], $headers)->assertNoContent();
        $this->getJson('/api/realms/me', $headers)->assertUnauthorized();
    }

    public function testASessionEndsWhenThePasswordChangesAndADeniedCodeGivesNothing(): void
    {
        $user = User::factory()->create();
        $headers = $this->signIn($user);
        $user->forceFill(['password' => bcrypt('another-password')])->save();
        $this->getJson('/api/realms/me', $headers)->assertUnauthorized();

        $start = $this->postJson('/api/realms/auth/start')->json();
        $this->actingAs($user)->postJson('/api/client/realms/device', ['code' => $start['user_code'], 'approve' => false])->assertNoContent();
        $this->postJson('/api/realms/auth/token', ['device_code' => $start['device_code']])->assertForbidden();
    }

    public function testAddingFilteringAndPower(): void
    {
        [$user, $first] = $this->account();
        $second = $this->server($user);
        [, $other] = $this->account();

        $this->actingAs($user)->putJson("/api/client/realms/servers/$first->uuid")->assertNoContent();
        $this->actingAs($user)->putJson("/api/client/realms/servers/$other->uuid")->assertNotFound();
        $headers = $this->signIn($user);

        $this->getJson('/api/realms/servers', $headers)->assertOk()->assertJsonCount(2, 'servers');
        $this->getJson('/api/realms/servers?filter=added', $headers)->assertJsonCount(1, 'servers')
            ->assertJsonPath('servers.0.id', $first->uuid)->assertJsonPath('servers.0.status', 'running')->assertJsonPath('servers.0.in_realms', true)
            ->assertJsonPath('servers.0.relationship', 'owner')->assertJsonPath('servers.0.can.stop', true);

        $this->power->shouldReceive('send')->once()->with('restart')->andReturn(new \GuzzleHttp\Psr7\Response());
        $this->postJson("/api/realms/servers/$second->uuid/power", ['signal' => 'restart'], $headers)->assertNoContent();
        $this->postJson("/api/realms/servers/$second->uuid/power", ['signal' => 'kill'], $headers)->assertStatus(422);
        $this->postJson("/api/realms/servers/$other->uuid/power", ['signal' => 'stop'], $headers)->assertNotFound();
    }

    public function testAUserOfAServerAddsItThemselvesAndControlsOnlyWhatTheyMay(): void
    {
        [, $server] = $this->account();
        $friend = User::factory()->create();
        $headers = $this->signIn($friend);
        $this->getJson('/api/realms/servers', $headers)->assertOk()->assertJsonCount(0, 'servers');
        $this->actingAs($friend)->putJson("/api/client/realms/servers/$server->uuid")->assertNotFound();

        $subuser = Subuser::query()->create(['user_id' => $friend->id, 'server_id' => $server->id, 'permissions' => [Permission::ACTION_CONTROL_START]]);
        $this->actingAs($friend)->putJson("/api/client/realms/servers/$server->uuid")->assertNoContent();
        $this->app['auth']->forgetGuards();

        $this->getJson('/api/realms/servers?filter=added', $headers)->assertJsonCount(1, 'servers')
            ->assertJsonPath('servers.0.relationship', 'subuser')->assertJsonPath('servers.0.can.start', true)->assertJsonPath('servers.0.can.stop', false);
        $this->postJson("/api/realms/servers/$server->uuid/power", ['signal' => 'stop'], $headers)->assertForbidden();
        $this->power->shouldReceive('send')->once()->with('start')->andReturn(new \GuzzleHttp\Psr7\Response());
        $this->postJson("/api/realms/servers/$server->uuid/power", ['signal' => 'start'], $headers)->assertNoContent();

        // Taken off the server, it is gone from their Realms too.
        $subuser->delete();
        $this->getJson('/api/realms/servers?filter=added', $headers)->assertJsonCount(0, 'servers');
    }
}

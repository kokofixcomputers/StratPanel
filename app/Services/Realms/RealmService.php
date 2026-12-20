<?php

namespace Pterodactyl\Services\Realms;

use Pterodactyl\Models\User;
use Pterodactyl\Models\Server;
use Pterodactyl\Models\Permission;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Pterodactyl\Repositories\Wings\DaemonServerRepository;
use Pterodactyl\Services\Minecraft\MinecraftLinkService;

/** Which servers are in the Realms menu of a person, what they may do with them and whether they are up. */
class RealmService
{
    private const STATE_SECONDS = 3;
    private const SIGNALS = ['start' => Permission::ACTION_CONTROL_START, 'stop' => Permission::ACTION_CONTROL_STOP, 'restart' => Permission::ACTION_CONTROL_RESTART];

    public function __construct(private DaemonServerRepository $daemon)
    {
    }

    /** Ids of the servers the person added themselves. */
    public function addedIds(User $user): Collection
    {
        return DB::table('realm_servers')->where('user_id', $user->id)->pluck('server_id');
    }

    /**
     * The servers a person can open (their own and those they are a user of). "added" keeps those they added to Realms.
     *
     * @return Collection<int, Server>
     */
    public function servers(User $user, string $filter = 'all'): Collection
    {
        $ids = $user->accessibleServers()->pluck('servers.id');
        if ($filter === 'added') {
            $ids = $ids->intersect($this->addedIds($user));
        }

        return Server::query()->whereIn('id', $ids->values())
            ->with(['node', 'user', 'allocation', 'domains', 'tunnels', 'autoSleep', 'subusers', 'transfer'])
            ->orderBy('name')->orderBy('id')->get();
    }

    /** A server the person can see here, by uuid. */
    public function find(User $user, string $uuid): ?Server
    {
        return $this->servers($user)->firstWhere('uuid', $uuid);
    }

    public function add(User $user, Server $server): void
    {
        DB::table('realm_servers')->insertOrIgnore(['user_id' => $user->id, 'server_id' => $server->id, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function remove(User $user, Server $server): void
    {
        DB::table('realm_servers')->where(['user_id' => $user->id, 'server_id' => $server->id])->delete();
    }

    /** @return array{start: bool, stop: bool, restart: bool} */
    public function abilities(User $user, Server $server): array
    {
        return array_map(fn (string $permission) => $user->can($permission, $server), self::SIGNALS);
    }

    /**
     * offline, starting, running or stopping, as the node says. suspended, installing, unavailable (maintenance, transfer,
     * restore) and unreachable (the node did not answer) are the reasons it can not be asked.
     */
    public function status(Server $server): string
    {
        if ($server->isSuspended()) {
            return 'suspended';
        }
        if (!$server->isInstalled()) {
            return 'installing';
        }
        if ($server->status !== null || $server->node->isUnderMaintenance() || $server->transfer) {
            return 'unavailable';
        }
        // A node that does not answer is left alone for a moment, or every one of its servers would wait for it again.
        if (Cache::has("realms:down:$server->node_id")) {
            return 'unreachable';
        }

        return Cache::remember("realms:state:$server->uuid", self::STATE_SECONDS, function () use ($server) {
            try {
                $state = $this->daemon->setServer($server)->getDetails()['state'] ?? 'offline';
            } catch (\Pterodactyl\Exceptions\Http\Connection\DaemonConnectionException) {
                Cache::put("realms:down:$server->node_id", true, 10);

                return 'unreachable';
            }

            return in_array($state, ['starting', 'running', 'stopping'], true) ? $state : 'offline';
        });
    }

    public function forgetStatus(Server $server): void
    {
        Cache::forget("realms:state:$server->uuid");
    }

    /** A domain when the server has one, else a tunnel, else the default allocation. */
    public function address(Server $server): ?string
    {
        if ($domain = $server->domains->first()) {
            return $domain->domain;
        }
        if ($tunnel = $server->tunnels->firstWhere('status', 'active')) {
            return $tunnel->address;
        }
        $allocation = $server->allocation;

        return $allocation ? ($allocation->ip_alias ?: $allocation->ip) . ':' . $allocation->port : null;
    }

    /** @return array<string, mixed> */
    public function present(User $user, Server $server, Collection $added): array
    {
        return [
            'id' => $server->uuid,
            'name' => $server->name,
            'description' => $server->description ?? '',
            'owner' => [
                'username' => $server->user->minecraft_username ?: $server->user->username,
                'avatar' => MinecraftLinkService::avatar($server->user->minecraft_uuid),
            ],
            'relationship' => $server->owner_id === $user->id ? 'owner' : 'subuser',
            'in_realms' => $added->contains($server->id),
            'status' => $this->status($server),
            // Stopped by auto sleep: joining wakes it up.
            'sleeping' => (bool) ($server->autoSleep?->enabled && $server->autoSleep?->slept_at),
            'address' => $this->address($server),
            'can' => $this->abilities($user, $server),
        ];
    }
}

<?php

namespace Pterodactyl\Services\Realms;

use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use Pterodactyl\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;

/**
 * Signing a game in without a password ever being typed into it: the game asks for a code, the person opens a page of the panel
 * in their browser and approves it there, and the game then picks up a token. The token only works on /api/realms.
 */
class RealmAuthService
{
    public const CODE_MINUTES = 10;
    public const SESSION_DAYS = 90;
    public const INTERVAL_SECONDS = 3;

    // No letters and digits that look alike.
    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    /** @return array{device_code: string, user_code: string} */
    public function start(string $client, ?string $ip): array
    {
        $device = Str::random(64);
        $code = '';
        for ($i = 0; $i < 8; ++$i) {
            $code .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }
        $code = substr($code, 0, 4) . '-' . substr($code, 4);

        $expires = now()->addMinutes(self::CODE_MINUTES);
        Cache::put($this->deviceKey($device), ['code' => $code, 'client' => $client, 'ip' => $ip, 'status' => 'pending', 'user_id' => null, 'expires' => $expires->getTimestamp()], $expires);
        Cache::put($this->codeKey($code), $this->deviceKey($device), $expires);

        return ['device_code' => $device, 'user_code' => $code];
    }

    /** The waiting sign in behind a code a person typed or opened, null when there is none. */
    public function pending(string $code): ?array
    {
        $key = Cache::get($this->codeKey($code));
        $state = $key ? Cache::get($key) : null;

        return $state && $state['status'] === 'pending' ? $state : null;
    }

    public function decide(string $code, User $user, bool $approve): bool
    {
        if (!$this->pending($code)) {
            return false;
        }

        // Taking the code away first means it can only be answered once.
        $key = Cache::pull($this->codeKey($code));
        $state = $key ? Cache::get($key) : null;
        if (!$state || $state['status'] !== 'pending') {
            return false;
        }

        $state['status'] = $approve ? 'approved' : 'denied';
        $state['user_id'] = $user->id;
        Cache::put($key, $state, CarbonImmutable::createFromTimestamp($state['expires']));

        return true;
    }

    /**
     * What the game gets when it asks whether the person approved. The token is given out once.
     *
     * @return array{status: string, token?: string, user?: User, expires_at?: CarbonImmutable}
     */
    public function claim(string $device): array
    {
        $key = $this->deviceKey($device);
        $state = Cache::get($key);
        if (!$state) {
            return ['status' => 'expired'];
        }
        if ($state['status'] === 'pending') {
            return ['status' => 'pending'];
        }

        $state = Cache::pull($key);
        $user = $state && $state['status'] === 'approved' ? User::query()->find($state['user_id']) : null;
        if (!$user) {
            return ['status' => 'denied'];
        }

        $token = 'strr_' . Str::random(59);
        $expires = CarbonImmutable::now()->addDays(self::SESSION_DAYS);
        DB::table('realm_sessions')->insert([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'password_hash' => hash('sha256', $user->password),
            'name' => $state['client'],
            'ip' => $state['ip'],
            'expires_at' => $expires,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return ['status' => 'approved', 'token' => $token, 'user' => $user, 'expires_at' => $expires];
    }

    /** Who a token belongs to. A session ends when it runs out, and when the password of the account changes. */
    public function resolve(string $token): ?User
    {
        $session = DB::table('realm_sessions')->where('token_hash', hash('sha256', $token))->first();
        if (!$session) {
            return null;
        }

        $user = User::query()->find($session->user_id);
        if (!$user || now()->gt($session->expires_at) || !hash_equals($session->password_hash, hash('sha256', $user->password))) {
            DB::table('realm_sessions')->where('id', $session->id)->delete();

            return null;
        }

        // Using it keeps it alive.
        if (!$session->last_used_at || now()->subMinutes(5)->gt($session->last_used_at)) {
            DB::table('realm_sessions')->where('id', $session->id)->update(['last_used_at' => now(), 'expires_at' => now()->addDays(self::SESSION_DAYS)]);
        }

        return $user;
    }

    public function revoke(string $token): void
    {
        DB::table('realm_sessions')->where('token_hash', hash('sha256', $token))->delete();
    }

    private function deviceKey(string $device): string
    {
        return 'realms:device:' . hash('sha256', $device);
    }

    private function codeKey(string $code): string
    {
        return 'realms:code:' . strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $code));
    }
}

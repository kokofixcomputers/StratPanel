<?php

namespace Pterodactyl\Http\Controllers\Api\Realms;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\JsonResponse;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Services\Realms\RealmAuthService;
use Pterodactyl\Services\Minecraft\MinecraftLinkService;

class AuthController extends Controller
{
    public function __construct(private RealmAuthService $auth)
    {
    }

    public function start(Request $request): JsonResponse
    {
        $data = $request->validate(['client_name' => 'sometimes|nullable|string|max:64']);
        $codes = $this->auth->start(trim((string) ($data['client_name'] ?? '')) ?: 'Minecraft', $request->ip());

        return new JsonResponse($codes + [
            'verification_url' => url('/account/realms/link') . '?code=' . $codes['user_code'],
            'expires_in' => RealmAuthService::CODE_MINUTES * 60,
            'interval' => RealmAuthService::INTERVAL_SECONDS,
        ]);
    }

    public function token(Request $request): JsonResponse
    {
        $data = $request->validate(['device_code' => 'required|string|size:64']);
        $result = $this->auth->claim($data['device_code']);

        return match ($result['status']) {
            'pending' => new JsonResponse(['status' => 'pending'], 202),
            'denied' => new JsonResponse(['status' => 'denied'], 403),
            'expired' => new JsonResponse(['status' => 'expired'], 410),
            default => new JsonResponse([
                'status' => 'approved',
                'session_token' => $result['token'],
                'expires_at' => $result['expires_at']->toAtomString(),
                'user' => $this->describe($result['user']),
            ]),
        };
    }

    public function me(Request $request): JsonResponse
    {
        return new JsonResponse($this->describe($request->user()));
    }

    public function logout(Request $request): Response
    {
        $this->auth->revoke($request->bearerToken());

        return response()->noContent();
    }

    private function describe(\Pterodactyl\Models\User $user): array
    {
        return [
            'username' => $user->username,
            'minecraft_username' => $user->minecraft_username,
            'avatar' => MinecraftLinkService::avatar($user->minecraft_uuid),
        ];
    }
}

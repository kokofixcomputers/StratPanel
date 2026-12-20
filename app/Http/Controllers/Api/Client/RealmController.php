<?php

namespace Pterodactyl\Http\Controllers\Api\Client;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Pterodactyl\Models\ApiKey;
use Pterodactyl\Models\Server;
use Illuminate\Http\JsonResponse;
use Pterodactyl\Facades\Activity;
use Illuminate\Support\Facades\DB;
use Pterodactyl\Exceptions\DisplayException;
use Pterodactyl\Services\Realms\RealmService;
use Pterodactyl\Services\Realms\RealmAuthService;

/** The Realms side of the web panel: adding servers and approving games that want to sign in. */
class RealmController extends ClientApiController
{
    public function __construct(private RealmService $realms, private RealmAuthService $auth)
    {
        parent::__construct();
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        return new JsonResponse([
            'servers' => $this->realms->servers($user, 'added')->pluck('uuid')->values(),
            'sessions' => DB::table('realm_sessions')->where('user_id', $user->id)->where('expires_at', '>', now())->orderByDesc('id')
                ->get(['id', 'name', 'ip', 'created_at', 'last_used_at']),
        ]);
    }

    public function add(Request $request, string $uuid): Response
    {
        $this->realms->add($request->user(), $this->server($request, $uuid));

        return response()->noContent();
    }

    public function remove(Request $request, string $uuid): Response
    {
        $this->realms->remove($request->user(), $this->server($request, $uuid));

        return response()->noContent();
    }

    /** What is waiting behind a code, so the person can see what they are about to let in. */
    public function device(Request $request, string $code): JsonResponse
    {
        $state = $this->auth->pending($code) ?? abort(404, 'That code is not waiting. It may have expired, start again in the game.');

        return new JsonResponse(['client' => $state['client'], 'ip' => $state['ip']]);
    }

    /** @throws DisplayException */
    public function decide(Request $request): Response
    {
        // Only a person in a browser: an API key must not be able to make itself a session that outlives the key.
        abort_if($request->user()->currentAccessToken() instanceof ApiKey, 403, 'Approve this in your browser.');

        $data = $request->validate(['code' => 'required|string|max:16', 'approve' => 'required|boolean']);
        if (!$this->auth->decide($data['code'], $request->user(), (bool) $data['approve'])) {
            throw new DisplayException('That code is not waiting. It may have expired, start again in the game.');
        }

        if ($data['approve']) {
            Activity::event('user:realms.sign-in')->log();
        }

        return response()->noContent();
    }

    public function revoke(Request $request, int $session): Response
    {
        DB::table('realm_sessions')->where(['id' => $session, 'user_id' => $request->user()->id])->delete();

        return response()->noContent();
    }

    private function server(Request $request, string $uuid): Server
    {
        return $this->realms->find($request->user(), $uuid) ?? abort(404);
    }
}

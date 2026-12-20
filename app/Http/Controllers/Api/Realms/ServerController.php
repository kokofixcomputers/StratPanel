<?php

namespace Pterodactyl\Http\Controllers\Api\Realms;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Pterodactyl\Models\Server;
use Illuminate\Http\JsonResponse;
use Pterodactyl\Facades\Activity;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Services\Realms\RealmService;
use Pterodactyl\Repositories\Wings\DaemonPowerRepository;

class ServerController extends Controller
{
    public function __construct(private RealmService $realms, private DaemonPowerRepository $power)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['filter' => 'sometimes|in:all,added']);
        $user = $request->user();
        $added = $this->realms->addedIds($user);

        return new JsonResponse([
            'servers' => $this->realms->servers($user, $data['filter'] ?? 'all')
                ->map(fn (Server $server) => $this->realms->present($user, $server, $added))->values(),
        ]);
    }

    public function view(Request $request, string $uuid): JsonResponse
    {
        $user = $request->user();

        return new JsonResponse($this->realms->present($user, $this->server($request, $uuid), $this->realms->addedIds($user)));
    }

    public function power(Request $request, string $uuid): Response
    {
        $signal = $request->validate(['signal' => 'required|in:start,stop,restart'])['signal'];
        $server = $this->server($request, $uuid);

        abort_unless($this->realms->abilities($request->user(), $server)[$signal], 403, 'You may not do that with this server.');
        // Suspended, installing, on a node in maintenance and the like are refused the same way as in the panel.
        $server->validateCurrentState();

        $this->power->setServer($server)->send($signal);
        $this->realms->forgetStatus($server);

        Activity::event("server:power.$signal")->subject($server)->log();

        return response()->noContent();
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

    /** Somebody else's server is "not found", never "forbidden". */
    private function server(Request $request, string $uuid): Server
    {
        return $this->realms->find($request->user(), $uuid) ?? abort(404, 'No such server.');
    }
}

<?php

namespace Pterodactyl\Http\Middleware\Api;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Pterodactyl\Services\Realms\RealmAuthService;
use Symfony\Component\HttpKernel\Exception\UnauthorizedHttpException;

/** The token of a signed in game. It is not an API key of the panel and works nowhere but /api/realms. */
class RealmSession
{
    public function __construct(private RealmAuthService $auth)
    {
    }

    public function handle(Request $request, Closure $next): mixed
    {
        $user = $request->bearerToken() ? $this->auth->resolve($request->bearerToken()) : null;
        if (!$user) {
            throw new UnauthorizedHttpException('Bearer', 'Sign in again.');
        }

        Auth::setUser($user);
        $request->setUserResolver(fn () => $user);

        return $next($request);
    }
}

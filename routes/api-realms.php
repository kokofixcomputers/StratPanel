<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Api\Realms;
use Pterodactyl\Http\Middleware\Api\RealmSession;

/*
|--------------------------------------------------------------------------
| Realms API
|--------------------------------------------------------------------------
|
| Endpoint: /api/realms, for the Realms mod. See REALMS_API.md.
|
*/
Route::post('/auth/start', [Realms\AuthController::class, 'start'])->middleware('throttle:10,1,realms-start');
Route::post('/auth/token', [Realms\AuthController::class, 'token'])->middleware('throttle:60,1,realms-token');

Route::middleware([RealmSession::class, 'throttle:240,1,realms'])->group(function () {
    Route::get('/me', [Realms\AuthController::class, 'me']);
    Route::post('/auth/logout', [Realms\AuthController::class, 'logout']);
    Route::get('/servers', [Realms\ServerController::class, 'index']);
    Route::prefix('/servers/{uuid}')->where(['uuid' => '[0-9a-f-]{36}'])->group(function () {
        Route::get('/', [Realms\ServerController::class, 'view']);
        Route::post('/power', [Realms\ServerController::class, 'power'])->middleware('throttle:20,1,realms-power');
        Route::put('/realm', [Realms\ServerController::class, 'add']);
        Route::delete('/realm', [Realms\ServerController::class, 'remove']);
    });
});

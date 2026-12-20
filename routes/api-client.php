<?php

use Pterodactyl\Enum\ResourceLimit;
use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Api\Client;
use Pterodactyl\Http\Middleware\Activity\ServerSubject;
use Pterodactyl\Http\Middleware\Activity\AccountSubject;
use Pterodactyl\Http\Middleware\RequireTwoFactorAuthentication;
use Pterodactyl\Http\Middleware\Api\Client\Server\ResourceBelongsToServer;
use Pterodactyl\Http\Middleware\Api\Client\Server\AuthenticateServerAccess;

/*
|--------------------------------------------------------------------------
| Client Control API
|--------------------------------------------------------------------------
|
| Endpoint: /api/client
|
*/
Route::get('/', [Client\ClientController::class, 'index'])->name('api:client.index');
Route::get('/permissions', [Client\ClientController::class, 'permissions']);
Route::prefix('/theme')->middleware('admin.can:settings.branding.update')->group(function () {
    Route::get('/', [Client\ThemeController::class, 'show']);
    Route::put('/', [Client\ThemeController::class, 'update']);
    Route::delete('/', [Client\ThemeController::class, 'destroy']);
    Route::post('/background', [Client\ThemeController::class, 'background']);
    Route::get('/eggs', [Client\ThemeController::class, 'eggs']);
    Route::get('/nodes', [Client\ThemeController::class, 'nodes']);
    Route::get('/presets', [Client\ThemeController::class, 'presets']);
    Route::post('/presets', [Client\ThemeController::class, 'savePreset']);
    Route::put('/presets/{preset}', [Client\ThemeController::class, 'renamePreset'])->where('preset', '[a-z0-9]{8}');
    Route::delete('/presets/{preset}', [Client\ThemeController::class, 'deletePreset'])->where('preset', '[a-z0-9]{8}');
    Route::get('/branding', [Client\ThemeController::class, 'branding']);
    Route::put('/branding', [Client\ThemeController::class, 'saveBranding']);
    Route::post('/branding/favicon', [Client\ThemeController::class, 'favicon']);
    Route::delete('/branding/favicon', [Client\ThemeController::class, 'removeFavicon']);
});
Route::get('/palette', [Client\ClientController::class, 'palette']);
Route::get('/minecraft/lookup', [Client\MinecraftAccountController::class, 'lookup'])->middleware('throttle:30,1');
Route::get('/self-service', [Client\SelfServiceController::class, 'index']);

/*
|--------------------------------------------------------------------------
| Realms
|--------------------------------------------------------------------------
|
| Endpoint: /api/client/realms
|
*/
Route::prefix('/realms')->group(function () {
    Route::get('/', [Client\RealmController::class, 'index']);
    Route::get('/device/{code}', [Client\RealmController::class, 'device'])->where('code', '[A-Za-z0-9-]{8,16}')->middleware('throttle:20,1,realms-code');
    Route::post('/device', [Client\RealmController::class, 'decide'])->middleware('throttle:20,1,realms-code');
    Route::delete('/sessions/{session}', [Client\RealmController::class, 'revoke'])->whereNumber('session');
    Route::put('/servers/{uuid}', [Client\RealmController::class, 'add'])->whereUuid('uuid');
    Route::delete('/servers/{uuid}', [Client\RealmController::class, 'remove'])->whereUuid('uuid');
});

/*
|--------------------------------------------------------------------------
| Boxes and the store
|--------------------------------------------------------------------------
|
| Endpoint: /api/client/store, /api/client/boxes
|
*/
Route::prefix('/store')->group(function () {
    Route::get('/', [Client\StoreController::class, 'index']);
    Route::post('/checkout', [Client\StoreController::class, 'checkout'])->middleware('throttle:10,1');
    Route::get('/orders', [Client\StoreController::class, 'orders']);
    Route::post('/orders/{order}/confirm', [Client\StoreController::class, 'confirm'])->where('order', '[0-9a-f-]{36}')->middleware('throttle:30,1');
});
Route::prefix('/boxes')->group(function () {
    Route::get('/', [Client\BoxController::class, 'index']);
    Route::get('/{box}', [Client\BoxController::class, 'show'])->where('box', '[0-9a-f-]{36}');
    Route::post('/{box}/servers', [Client\BoxController::class, 'createServer'])->where('box', '[0-9a-f-]{36}')->middleware('throttle:10,1');
    Route::patch('/{box}/servers/{member}', [Client\BoxController::class, 'resizeServer'])->where(['box' => '[0-9a-f-]{36}', 'member' => '[0-9a-f-]{36}']);
});

/*
|--------------------------------------------------------------------------
| Dashboard folders and stars
|--------------------------------------------------------------------------
|
| Endpoint: /api/client/dashboard
|
*/
Route::prefix('/dashboard')->group(function () {
    Route::get('/', [Client\DashboardLayoutController::class, 'index']);
    Route::get('/players', [Client\PlayerCountsController::class, 'index'])->middleware('throttle:60,1');
    Route::post('/folders', [Client\DashboardLayoutController::class, 'storeFolder']);
    Route::post('/folders/order', [Client\DashboardLayoutController::class, 'reorder']);
    Route::patch('/folders/{folder}', [Client\DashboardLayoutController::class, 'updateFolder'])->whereNumber('folder');
    Route::delete('/folders/{folder}', [Client\DashboardLayoutController::class, 'destroyFolder'])->whereNumber('folder');
    Route::put('/servers/{uuid}', [Client\DashboardLayoutController::class, 'setServer'])->whereUuid('uuid');
});

/*
|--------------------------------------------------------------------------
| CurseForge
|--------------------------------------------------------------------------
|
| Endpoint: /api/client/curseforge
|
| The panel holds the API key and asks CurseForge on behalf of the browser, see the controller.
|
*/
Route::prefix('/curseforge')->group(function () {
    Route::get('/', [Client\CurseForgeController::class, 'status']);
    Route::get('/search', [Client\CurseForgeController::class, 'search']);
    Route::get('/categories', [Client\CurseForgeController::class, 'categories']);
    Route::get('/versions', [Client\CurseForgeController::class, 'versions']);
    Route::post('/mods', [Client\CurseForgeController::class, 'mods']);
    Route::post('/files', [Client\CurseForgeController::class, 'bulkFiles']);
    Route::post('/fingerprints', [Client\CurseForgeController::class, 'fingerprints']);
    Route::get('/mods/{mod}', [Client\CurseForgeController::class, 'mod'])->whereNumber('mod');
    Route::get('/mods/{mod}/description', [Client\CurseForgeController::class, 'description'])->whereNumber('mod');
    Route::get('/mods/{mod}/files', [Client\CurseForgeController::class, 'files'])->whereNumber('mod');
    Route::get('/mods/{mod}/files/{file}/changelog', [Client\CurseForgeController::class, 'changelog'])->whereNumber(['mod', 'file']);
});
Route::post('/self-service', [Client\SelfServiceController::class, 'store'])->middleware('throttle:10,1');

// What the pages of the admin area read and change.
Route::prefix('/admin')->group(base_path('routes/api-admin.php'));

Route::prefix('/account')->middleware(AccountSubject::class)->group(function () {
    Route::prefix('/')->withoutMiddleware(RequireTwoFactorAuthentication::class)->group(function () {
        Route::get('/', [Client\AccountController::class, 'index'])->name('api:client.account');
        Route::get('/two-factor', [Client\TwoFactorController::class, 'index']);
        Route::post('/two-factor', [Client\TwoFactorController::class, 'store']);
        Route::post('/two-factor/disable', [Client\TwoFactorController::class, 'delete']);
    });

    Route::put('/email', [Client\AccountController::class, 'updateEmail'])
        ->middleware('throttle')
        ->name('api:client.account.update-email');
    Route::put('/password', [Client\AccountController::class, 'updatePassword'])->name('api:client.account.update-password');

    Route::get('/activity', Client\ActivityLogController::class)->name('api:client.account.activity');
    Route::get('/resources', Client\ResourcesController::class)->name('api:client.account.resources');

    Route::get('/passkeys', [Client\PasskeyController::class, 'index']);
    Route::post('/passkeys/options', [Client\PasskeyController::class, 'options']);
    Route::post('/passkeys', [Client\PasskeyController::class, 'store']);
    Route::delete('/passkeys/{id}', [Client\PasskeyController::class, 'delete'])->whereNumber('id');

    Route::get('/minecraft', [Client\MinecraftAccountController::class, 'index']);
    Route::post('/minecraft', [Client\MinecraftAccountController::class, 'store'])->middleware('throttle:10,1');
    Route::delete('/minecraft', [Client\MinecraftAccountController::class, 'delete']);

    Route::get('/providers', [Client\ProviderController::class, 'index']);
    Route::delete('/providers/{key}', [Client\ProviderController::class, 'delete'])->where('key', '[a-z0-9][a-z0-9-]{0,38}[a-z0-9]');

    Route::get('/api-keys', [Client\ApiKeyController::class, 'index']);
    Route::post('/api-keys', [Client\ApiKeyController::class, 'store']);
    Route::delete('/api-keys/{identifier}', [Client\ApiKeyController::class, 'delete']);

    Route::prefix('/ssh-keys')->group(function () {
        Route::get('/', [Client\SSHKeyController::class, 'index']);
        Route::post('/', [Client\SSHKeyController::class, 'store']);
        Route::post('/remove', [Client\SSHKeyController::class, 'delete']);
    });
});

/*
|--------------------------------------------------------------------------
| Client Control API
|--------------------------------------------------------------------------
|
| Endpoint: /api/client/servers/{server}
|
*/
Route::group([
    'prefix' => '/servers/{server}',
    'middleware' => [
        ServerSubject::class,
        AuthenticateServerAccess::class,
        ResourceBelongsToServer::class,
    ],
], function () {
    Route::get('/', [Client\Servers\ServerController::class, 'index'])->name('api:client:server.view');
    Route::middleware([ResourceLimit::Websocket->middleware()])
        ->get('/websocket', Client\Servers\WebsocketController::class)
        ->name('api:client:server.ws');
    Route::get('/resources', Client\Servers\ResourceUtilizationController::class)->name('api:client:server.resources');
    Route::get('/activity', Client\Servers\ActivityLogController::class)->name('api:client:server.activity');

    Route::post('/command', [Client\Servers\CommandController::class, 'index']);
    Route::post('/power', [Client\Servers\PowerController::class, 'index']);

    Route::group(['prefix' => '/databases'], function () {
        Route::get('/', [Client\Servers\DatabaseController::class, 'index']);
        Route::middleware([ResourceLimit::Database->middleware()])
            ->post('/', [Client\Servers\DatabaseController::class, 'store']);
        Route::get('/sizes', [Client\Servers\DatabaseDataController::class, 'sizes']);
        Route::get('/{database}/tables', [Client\Servers\DatabaseDataController::class, 'tables']);
        Route::get('/{database}/tables/{table}', [Client\Servers\DatabaseDataController::class, 'rows']);
        Route::post('/{database}/tables/{table}', [Client\Servers\DatabaseDataController::class, 'insert']);
        Route::patch('/{database}/tables/{table}', [Client\Servers\DatabaseDataController::class, 'update']);
        Route::delete('/{database}/tables/{table}', [Client\Servers\DatabaseDataController::class, 'delete']);
        Route::post('/{database}/rotate-password', [Client\Servers\DatabaseController::class, 'rotatePassword']);
        Route::delete('/{database}', [Client\Servers\DatabaseController::class, 'delete']);
    });

    Route::group(['prefix' => '/private-network'], function () {
        Route::get('/', [Client\Servers\PrivateNetworkController::class, 'index']);
        Route::post('/', [Client\Servers\PrivateNetworkController::class, 'join']);
        Route::delete('/', [Client\Servers\PrivateNetworkController::class, 'leave']);
    });

    Route::group(['prefix' => '/tunnels'], function () {
        Route::get('/', [Client\Servers\TunnelController::class, 'index']);
        Route::post('/', [Client\Servers\TunnelController::class, 'store']);
        Route::delete('/{tunnel}', [Client\Servers\TunnelController::class, 'delete'])->whereNumber('tunnel');
    });

    Route::group(['prefix' => '/split'], function () {
        Route::get('/', [Client\Servers\SplitController::class, 'index']);
        Route::post('/', [Client\Servers\SplitController::class, 'store']);
        Route::put('/', [Client\Servers\SplitController::class, 'update']);
        Route::delete('/{part}', [Client\Servers\SplitController::class, 'delete']);
    });

    Route::group(['prefix' => '/trash'], function () {
        Route::get('/', [Client\Servers\TrashController::class, 'index']);
        Route::delete('/', [Client\Servers\TrashController::class, 'empty']);
        Route::post('/{item}/restore', [Client\Servers\TrashController::class, 'restore']);
        Route::delete('/{item}', [Client\Servers\TrashController::class, 'delete']);
    });

    Route::group(['prefix' => '/files', 'middleware' => [Pterodactyl\Http\Middleware\Api\Client\Server\ProtectTrashFolder::class]], function () {
        Route::get('/list', [Client\Servers\FileController::class, 'directory']);
        Route::get('/contents', [Client\Servers\FileController::class, 'contents']);
        Route::get('/download', [Client\Servers\FileController::class, 'download']);
        Route::put('/rename', [Client\Servers\FileController::class, 'rename']);
        Route::post('/copy', [Client\Servers\FileController::class, 'copy']);
        Route::post('/write', [Client\Servers\FileController::class, 'write']);
        Route::post('/compress', [Client\Servers\FileController::class, 'compress']);
        Route::post('/decompress', [Client\Servers\FileController::class, 'decompress']);
        Route::get('/task/{task}', [Client\Servers\FileController::class, 'task']);
        Route::post('/delete', [Client\Servers\FileController::class, 'delete']);
        Route::post('/create-folder', [Client\Servers\FileController::class, 'create']);
        Route::post('/chmod', [Client\Servers\FileController::class, 'chmod']);
        Route::middleware([ResourceLimit::FilePull->middleware()])
            ->post('/pull', [Client\Servers\FileController::class, 'pull']);
        // Look at an SFTP or FTP server before importing from it.
        Route::middleware([ResourceLimit::FilePull->middleware()])
            ->post('/import/test', [Client\Servers\ImportController::class, 'test']);
        Route::get('/upload', Client\Servers\FileUploadController::class);
    });

    Route::group(['prefix' => '/schedules'], function () {
        Route::get('/', [Client\Servers\ScheduleController::class, 'index']);
        Route::middleware([ResourceLimit::Schedule->middleware()])
            ->post('/', [Client\Servers\ScheduleController::class, 'store']);
        Route::get('/{schedule}', [Client\Servers\ScheduleController::class, 'view']);
        Route::post('/{schedule}', [Client\Servers\ScheduleController::class, 'update']);
        Route::post('/{schedule}/execute', [Client\Servers\ScheduleController::class, 'execute']);
        Route::delete('/{schedule}', [Client\Servers\ScheduleController::class, 'delete']);

        Route::post('/{schedule}/tasks', [Client\Servers\ScheduleTaskController::class, 'store']);
        Route::post('/{schedule}/tasks/{task}', [Client\Servers\ScheduleTaskController::class, 'update']);
        Route::delete('/{schedule}/tasks/{task}', [Client\Servers\ScheduleTaskController::class, 'delete']);
    });

    Route::group(['prefix' => '/network'], function () {
        Route::get('/allocations', [Client\Servers\NetworkAllocationController::class, 'index']);
        Route::middleware([ResourceLimit::Allocation->middleware()])
            ->post('/allocations', [Client\Servers\NetworkAllocationController::class, 'store']);
        Route::post('/allocations/{allocation}', [Client\Servers\NetworkAllocationController::class, 'update']);
        Route::post('/allocations/{allocation}/primary', [Client\Servers\NetworkAllocationController::class, 'setPrimary']);
        Route::delete('/allocations/{allocation}', [Client\Servers\NetworkAllocationController::class, 'delete']);
    });

    // Work that goes on in the background on the node: imports, archives, downloads.
    Route::group(['prefix' => '/jobs'], function () {
        Route::get('/', [Client\Servers\JobController::class, 'index']);
        Route::get('/{job}', [Client\Servers\JobController::class, 'show']);
        Route::delete('/{job}', [Client\Servers\JobController::class, 'destroy']);
        Route::middleware([ResourceLimit::FilePull->middleware()])->group(function () {
            Route::post('/import', [Client\Servers\JobController::class, 'import']);
            Route::post('/pull', [Client\Servers\JobController::class, 'pull']);
        });
    });

    Route::get('/automodpack', [Client\Servers\AutomodpackController::class, 'index'])->middleware('throttle:20,1');

    Route::group(['prefix' => '/domains'], function () {
        Route::get('/', [Client\Servers\DomainController::class, 'index']);
        Route::post('/', [Client\Servers\DomainController::class, 'store']);
        Route::get('/check', [Client\Servers\DomainController::class, 'check'])->middleware('throttle:30,1');
        Route::post('/{domain}/certificate', [Client\Servers\DomainController::class, 'certificate'])->where('domain', '[0-9]+');
        Route::delete('/{domain}', [Client\Servers\DomainController::class, 'delete'])->where('domain', '[0-9]+');
    });

    Route::group(['prefix' => '/users'], function () {
        Route::get('/', [Client\Servers\SubuserController::class, 'index']);
        Route::middleware([ResourceLimit::Subuser->middleware()])
            ->post('/', [Client\Servers\SubuserController::class, 'store']);
        Route::get('/{user}', [Client\Servers\SubuserController::class, 'view']);
        Route::post('/{user}', [Client\Servers\SubuserController::class, 'update']);
        Route::delete('/{user}', [Client\Servers\SubuserController::class, 'delete']);
    });

    Route::group(['prefix' => '/backups'], function () {
        Route::get('/', [Client\Servers\BackupController::class, 'index']);
        Route::post('/', [Client\Servers\BackupController::class, 'store']);
        Route::get('/{backup}', [Client\Servers\BackupController::class, 'view']);
        Route::get('/{backup}/download', [Client\Servers\BackupController::class, 'download']);
        Route::post('/{backup}/lock', [Client\Servers\BackupController::class, 'toggleLock']);
        Route::middleware([ResourceLimit::Backup->middleware()])
            ->post('/{backup}/restore', [Client\Servers\BackupController::class, 'restore']);
        Route::delete('/{backup}', [Client\Servers\BackupController::class, 'delete']);
    });

    Route::group(['prefix' => '/startup'], function () {
        Route::get('/', [Client\Servers\StartupController::class, 'index']);
        Route::put('/variable', [Client\Servers\StartupController::class, 'update']);
        Route::get('/environment', [Client\Servers\EnvironmentVariableController::class, 'index']);
        Route::post('/environment', [Client\Servers\EnvironmentVariableController::class, 'store']);
        Route::delete('/environment/{key}', [Client\Servers\EnvironmentVariableController::class, 'destroy']);
    });

    Route::group(['prefix' => '/settings'], function () {
        Route::post('/rename', [Client\Servers\SettingsController::class, 'rename']);
        Route::post('/reinstall', [Client\Servers\SettingsController::class, 'reinstall']);
        Route::put('/docker-image', [Client\Servers\SettingsController::class, 'dockerImage']);
        Route::get('/export', Client\Servers\ExportController::class);
        Route::get('/auto-sleep', [Client\Servers\AutoSleepController::class, 'index']);
        Route::put('/auto-sleep', [Client\Servers\AutoSleepController::class, 'update']);
    });
});

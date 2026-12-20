import React, { lazy } from 'react';
import ServerConsole from '@/components/server/console/ServerConsoleContainer';
import DatabasesContainer from '@/components/server/databases/DatabasesContainer';
import DatabaseDataContainer from '@/components/server/databases/DatabaseDataContainer';
import ScheduleContainer from '@/components/server/schedules/ScheduleContainer';
import UsersContainer from '@/components/server/users/UsersContainer';
import BackupContainer from '@/components/server/backups/BackupContainer';
import DomainsContainer from '@/components/server/domains/DomainsContainer';
import NetworkContainer from '@/components/server/network/NetworkContainer';
import StartupContainer from '@/components/server/startup/StartupContainer';
import VersionsContainer from '@/components/server/versions/VersionsContainer';
import PropertiesContainer from '@/components/server/properties/PropertiesContainer';
import PlayersContainer from '@/components/server/players/PlayersContainer';
import ContentContainer from '@/components/server/content/ContentContainer';
import WorldsContainer from '@/components/server/worlds/WorldsContainer';
import ProjectPage from '@/components/server/content/ProjectPage';
import SplitContainer from '@/components/server/split/SplitContainer';
import TrashContainer from '@/components/server/trash/TrashContainer';
import ImporterContainer from '@/components/server/importer/ImporterContainer';
import ToolsContainer from '@/components/server/tools/ToolsContainer';
import { FilesPage, FileEditPage } from '@/components/server/files/FilesPage';
import SettingsContainer from '@/components/server/settings/SettingsContainer';
import AccountOverviewContainer from '@/components/dashboard/AccountOverviewContainer';
import AccountApiContainer from '@/components/dashboard/AccountApiContainer';
import AccountSSHContainer from '@/components/dashboard/ssh/AccountSSHContainer';
import AccountProvidersContainer from '@/components/dashboard/signin/AccountProvidersContainer';
import AccountPasskeysContainer from '@/components/dashboard/signin/AccountPasskeysContainer';
import RealmsAccountContainer from '@/components/dashboard/realms/RealmsAccountContainer';
import RealmsLinkContainer from '@/components/dashboard/realms/RealmsLinkContainer';
import AccountResourcesContainer from '@/components/dashboard/AccountResourcesContainer';
import ActivityLogContainer from '@/components/dashboard/activity/ActivityLogContainer';
import ServerActivityLogContainer from '@/components/server/ServerActivityLogContainer';

// Each of the router files is already code split out appropriately — so
// all of the items above will only be loaded in when that router is loaded.
//
// These specific lazy loaded routes are to avoid loading in heavy screens
// for the server dashboard when they're only needed for specific instances.
const ScheduleEditContainer = lazy(() => import('@/components/server/schedules/ScheduleEditContainer'));

interface RouteDefinition {
    path: string;
    // If undefined is passed this route is still rendered into the router itself
    // but no navigation link is displayed in the sub-navigation menu.
    name: string | undefined;
    component: React.ComponentType;
    exact?: boolean;
}

interface ServerRouteDefinition extends RouteDefinition {
    permission: string | string[] | null;
}

interface Routes {
    // All of the routes available under "/account"
    account: RouteDefinition[];
    // All of the routes available under "/server/:id"
    server: ServerRouteDefinition[];
}

export default {
    account: [
        {
            path: '/',
            name: 'Account',
            component: AccountOverviewContainer,
            exact: true,
        },
        {
            path: '/resources',
            name: 'Resources',
            component: AccountResourcesContainer,
        },
        {
            path: '/realms',
            name: 'Realms',
            component: RealmsAccountContainer,
            exact: true,
        },
        {
            path: '/realms/link',
            name: undefined,
            component: RealmsLinkContainer,
        },
        {
            path: '/api',
            name: 'API Credentials',
            component: AccountApiContainer,
        },
        {
            path: '/ssh',
            name: 'SSH Keys',
            component: AccountSSHContainer,
        },
        {
            path: '/providers',
            name: 'Providers',
            component: AccountProvidersContainer,
        },
        {
            path: '/passkeys',
            name: 'Passkeys',
            component: AccountPasskeysContainer,
        },
        {
            path: '/activity',
            name: 'Activity',
            component: ActivityLogContainer,
        },
    ],
    server: [
        {
            path: '/',
            permission: null,
            name: 'Console',
            component: ServerConsole,
            exact: true,
        },
        {
            path: '/players',
            permission: 'control.*',
            name: 'Players',
            component: PlayersContainer,
        },
        {
            path: '/versions',
            permission: 'file.*',
            name: 'Versions',
            component: VersionsContainer,
        },
        {
            path: '/properties',
            permission: 'file.*',
            name: 'Properties',
            component: PropertiesContainer,
        },
        {
            path: '/mods',
            permission: 'file.*',
            name: 'Content',
            component: ContentContainer,
        },
        {
            path: '/worlds',
            permission: 'file.*',
            name: 'Worlds',
            component: WorldsContainer,
        },
        {
            // One project of Modrinth, opened from the results of Content.
            path: '/mods/project/:project',
            permission: 'file.*',
            name: undefined,
            component: ProjectPage,
        },
        {
            path: '/tools',
            permission: null,
            name: 'Tools',
            component: ToolsContainer,
        },
        {
            path: '/files',
            permission: 'file.*',
            name: 'Files',
            component: FilesPage,
        },
        {
            path: '/files/:action(edit|new)',
            permission: 'file.*',
            name: undefined,
            component: FileEditPage,
        },
        {
            path: '/import',
            permission: 'file.create',
            name: 'Importer',
            component: ImporterContainer,
        },
        {
            path: '/databases',
            permission: 'database.*',
            name: 'Databases',
            component: DatabasesContainer,
        },
        {
            path: '/databases/:databaseId',
            permission: 'database.view_password',
            name: undefined,
            component: DatabaseDataContainer,
        },
        {
            path: '/schedules',
            permission: 'schedule.*',
            name: 'Schedules',
            component: ScheduleContainer,
        },
        {
            path: '/schedules/:id',
            permission: 'schedule.*',
            name: undefined,
            component: ScheduleEditContainer,
        },
        {
            path: '/users',
            permission: 'user.*',
            name: 'Users',
            component: UsersContainer,
        },
        {
            path: '/backups',
            permission: 'backup.*',
            name: 'Backups',
            component: BackupContainer,
        },
        {
            path: '/network',
            permission: 'allocation.*',
            name: 'Network',
            component: NetworkContainer,
        },
        {
            path: '/domains',
            permission: 'allocation.*',
            name: 'Domains',
            component: DomainsContainer,
        },
        {
            // Only on the menu for the owner of the server, see ServerRouter.
            path: '/split',
            permission: null,
            name: 'Split',
            component: SplitContainer,
        },
        {
            // Only on the menu while the trash bin is on, see ServerRouter.
            path: '/trash',
            permission: 'trash.*',
            name: 'Trash',
            component: TrashContainer,
        },
        {
            path: '/startup',
            permission: 'startup.*',
            name: 'Environment Variables',
            component: StartupContainer,
        },
        {
            path: '/settings',
            permission: ['settings.*', 'file.sftp'],
            name: 'Settings',
            component: SettingsContainer,
        },
        {
            path: '/activity',
            permission: 'activity.*',
            name: 'Activity',
            component: ServerActivityLogContainer,
        },
    ],
} as Routes;

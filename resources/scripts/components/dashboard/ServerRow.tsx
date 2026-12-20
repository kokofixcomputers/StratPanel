import React, { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faServer } from '@fortawesome/free-solid-svg-icons';
import { CubeIcon, PlayIcon, RefreshIcon, ScaleIcon, StarIcon as StarSolid, StopIcon } from '@heroicons/react/solid';
import { CheckIcon, FolderAddIcon, FolderIcon, StarIcon } from '@heroicons/react/outline';
import classNames from 'classnames';
import { Link } from 'react-router-dom';
import { Server } from '@/api/server/getServer';
import { ServerPowerState, ServerStats } from '@/api/server/getServerResourceUsage';
import { bytesToString, mbToBytes } from '@/lib/formatters';
import tw, { TwStyle } from 'twin.macro';
import GreyRowBox from '@/components/elements/GreyRowBox';
import Spinner from '@/components/elements/Spinner';
import Sensitive from '@/components/elements/Sensitive';
import styled from 'styled-components/macro';
import RealmButton from '@/components/dashboard/realms/RealmButton';
import useServerSoftware from '@/components/dashboard/useServerSoftware';
import { iconFor, SoftwareType } from '@/lib/mcjars';
import sendPowerAction, { PowerSignal } from '@/api/server/sendPowerAction';
import { httpErrorToHuman } from '@/api/http';
import { DashboardFolder } from '@/api/dashboardLayout';
import { bannerFor, useThemeConfig } from '@/lib/themeConfig';
import { primaryAddress } from '@/lib/connection';
import DropdownMenu, { DropdownButtonRow } from '@/components/elements/DropdownMenu';

// Determines if the current value is in an alarm threshold so we can show it in red rather
// than the more faded default style.
const isAlarmState = (current: number, limit: number): boolean => limit > 0 && current / (limit * 1024 * 1024) >= 0.9;

const StatusIndicatorBox = styled(GreyRowBox)<{ $status: ServerPowerState | undefined }>`
    ${tw`grid grid-cols-12 gap-4 relative`};

    & .status-bar {
        ${tw`w-1.5 bg-red-500 absolute right-0 z-20 rounded-full m-2 opacity-90 transition-all duration-150`};
        height: calc(100% - 1rem);

        ${({ $status }) =>
            !$status || $status === 'offline'
                ? tw`bg-red-500`
                : $status === 'running'
                ? tw`bg-green-500`
                : tw`bg-yellow-500`};
    }

    &:hover .status-bar {
        ${tw`opacity-100`};
    }
`;

/** One number of a server (CPU, memory...), drawn the way the theme says (`row.metricStyle`): bars, tiles, rings or chips. */
const Metric = ({ label, value, limit, alarm, ratio, card }: Record<string, any>) => {
    const style = useThemeConfig().row.metricStyle;
    const note = ratio === undefined ? limit : `of ${limit}`;

    if (style === 'chips') {
        // The dot says how loaded it is: green, amber from 70 percent, red from 90.
        const dot =
            ratio === undefined
                ? 'bg-neutral-400'
                : ratio >= 90 || alarm
                ? 'bg-red-500'
                : ratio >= 70
                ? 'bg-amber-500'
                : 'bg-green-500';

        return (
            <div
                title={`${label}: ${value} ${note}`}
                css={tw`inline-flex items-center gap-1.5 rounded-full border border-neutral-500 bg-neutral-600 px-2.5 py-1`}
            >
                <span className={dot} css={tw`h-2 w-2 rounded-full flex-shrink-0`} />
                <span css={tw`text-2xs uppercase tracking-wide text-neutral-400`}>{label}</span>
                <span css={[tw`text-xs font-semibold`, alarm ? tw`text-red-600` : tw`text-neutral-100`]}>{value}</span>
            </div>
        );
    }

    if (style === 'rings') {
        const radius = 16;
        const circumference = 2 * Math.PI * radius;

        return (
            <div css={[tw`flex items-center gap-2.5`, card ? tw`min-w-0` : tw`w-36`]}>
                {ratio !== undefined && (
                    <svg viewBox={'0 0 40 40'} css={tw`h-10 w-10 flex-shrink-0 -rotate-90`} aria-hidden>
                        <circle
                            cx={20}
                            cy={20}
                            r={radius}
                            fill={'none'}
                            strokeWidth={4}
                            stroke={'rgb(var(--c-neutral-600))'}
                        />
                        <circle
                            cx={20}
                            cy={20}
                            r={radius}
                            fill={'none'}
                            strokeWidth={4}
                            strokeLinecap={'round'}
                            stroke={alarm ? 'rgb(var(--c-red-500))' : 'rgb(var(--c-primary-600))'}
                            strokeDasharray={circumference}
                            strokeDashoffset={circumference * (1 - Math.min(100, ratio) / 100)}
                            style={{ transition: 'stroke-dashoffset 500ms' }}
                        />
                    </svg>
                )}
                <div css={tw`min-w-0`}>
                    <span css={tw`block text-2xs uppercase tracking-wide text-neutral-400`}>{label}</span>
                    <span
                        css={[
                            tw`block text-sm font-semibold leading-tight`,
                            alarm ? tw`text-red-600` : tw`text-neutral-100`,
                        ]}
                    >
                        {value}
                    </span>
                    <span className={'metric-note'} css={tw`block text-2xs text-neutral-400 truncate`}>
                        {note}
                    </span>
                </div>
            </div>
        );
    }

    if (style === 'tiles') {
        return (
            <div
                css={[tw`rounded-lg border border-neutral-500 bg-neutral-600 px-3 py-2`, card ? tw`min-w-0` : tw`w-28`]}
            >
                <span css={tw`block text-2xs uppercase tracking-wide text-neutral-400`}>{label}</span>
                <span
                    css={[
                        tw`block text-base font-semibold leading-snug`,
                        alarm ? tw`text-red-600` : tw`text-neutral-50`,
                    ]}
                >
                    {value}
                </span>
                {ratio !== undefined && (
                    <div css={tw`mt-1 h-1 rounded-full bg-neutral-500 overflow-hidden`}>
                        <div
                            css={[tw`h-full rounded-full`, alarm ? tw`bg-red-500` : tw`bg-primary-600`]}
                            style={{ width: `${ratio}%` }}
                        />
                    </div>
                )}
                <span className={'metric-note'} css={tw`mt-1 block text-2xs text-neutral-400 truncate`}>
                    {note}
                </span>
            </div>
        );
    }

    return (
        <div css={card ? tw`min-w-0` : tw`w-32`}>
            <div css={tw`flex items-baseline justify-between`}>
                <span css={tw`text-2xs uppercase tracking-wide text-neutral-400`}>{label}</span>
                <span css={[tw`text-xs font-semibold`, alarm ? tw`text-red-600` : tw`text-neutral-100`]}>{value}</span>
            </div>
            {ratio !== undefined && (
                <div css={tw`mt-1.5 h-1.5 rounded-full bg-neutral-600 overflow-hidden`}>
                    <div
                        css={[
                            tw`h-full rounded-full transition-all duration-500`,
                            alarm ? tw`bg-red-500` : tw`bg-primary-600`,
                        ]}
                        style={{ width: `${ratio}%` }}
                    />
                </div>
            )}
            <p className={'metric-note'} css={tw`mt-1 text-2xs text-neutral-400`}>
                {note}
            </p>
        </div>
    );
};

/** "3d 4h", "2h 5m", "40s". */
export const uptimeText = (milliseconds: number): string => {
    const total = Math.floor(milliseconds / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;

    return `${total}s`;
};

type Timer = ReturnType<typeof setInterval>;

/**
 * Start, restart and stop of a server, small enough for a row of the list. Only the ones the user may use are shown. The row is a
 * link to the server, so a click on a button must not follow it.
 */
export const PowerActions = ({
    server,
    status,
    busy,
    error,
    onAction,
}: {
    server: Server;
    status: ServerPowerState | undefined;
    busy: PowerSignal | null;
    error: string | null;
    onAction: (signal: PowerSignal) => void;
}) => {
    const { start, stop, restart } = server.canControl;
    if (!start && !stop && !restart) return null;

    const button = (signal: PowerSignal, label: string, color: string, icon: React.ReactNode, disabled: boolean) => (
        <button
            type={'button'}
            title={label}
            aria-label={`${label} ${server.name}`}
            disabled={disabled || !!busy}
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onAction(signal);
            }}
            className={classNames(
                'fx flex h-9 w-9 items-center justify-center rounded-lg text-snow shadow transition-all duration-150 focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-40',
                color
            )}
        >
            {busy === signal ? <Spinner size={'small'} /> : icon}
        </button>
    );

    return (
        <div css={tw`flex flex-shrink-0 flex-col items-end`} onClick={(e) => e.stopPropagation()}>
            <div css={tw`flex items-center gap-2`}>
                {start &&
                    button(
                        'start',
                        'Start',
                        'bg-green-600 hover:bg-green-700 focus-visible:ring-green-600/30',
                        <PlayIcon className={'h-5 w-5'} />,
                        status !== 'offline'
                    )}
                {restart &&
                    button(
                        'restart',
                        'Restart',
                        'bg-amber-500 hover:bg-amber-600 focus-visible:ring-amber-500/30',
                        <RefreshIcon className={'h-5 w-5'} />,
                        status !== 'running' && status !== 'starting'
                    )}
                {stop &&
                    button(
                        'stop',
                        status === 'stopping' ? 'Stopping' : 'Stop',
                        'bg-red-600 hover:bg-red-700 focus-visible:ring-red-600/30',
                        <StopIcon className={'h-5 w-5'} />,
                        status !== 'running' && status !== 'starting'
                    )}
            </div>
            {error && <p css={tw`mt-1 max-w-[14rem] text-right text-2xs text-red-600`}>{error}</p>}
        </div>
    );
};

/** What a person can do with a server on the dashboard besides opening it: star it and put it in a folder. */
export interface RowOrganizer {
    starred: boolean;
    onToggleStar: () => void;
    folders: DashboardFolder[];
    folder: number | null;
    onMove: (folder: number | null) => void;
    onNewFolder: () => void;
}

const FolderMenu = ({ organizer, name }: { organizer: RowOrganizer; name: string }) => (
    <DropdownMenu
        renderToggle={(onClick) => (
            <button
                type={'button'}
                title={'Move to a folder'}
                aria-label={`Move ${name} to a folder`}
                className={classNames(
                    'row-organize rounded-md p-1 text-neutral-400 transition-opacity hover:text-neutral-50 focus-visible:opacity-100',
                    organizer.folder === null ? 'opacity-0 group-hover:opacity-100' : 'is-set'
                )}
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onClick(e);
                }}
            >
                <FolderIcon className={'h-4 w-4'} />
            </button>
        )}
    >
        <div css={tw`p-1 w-56`}>
            {organizer.folders.map((f) => (
                <DropdownButtonRow key={f.id} type={'button'} onClick={() => organizer.onMove(f.id)}>
                    <FolderIcon css={tw`w-4 h-4 mr-2 flex-shrink-0`} />
                    <span css={tw`truncate flex-1 text-left`}>{f.name}</span>
                    {organizer.folder === f.id && <CheckIcon css={tw`w-4 h-4 ml-2 flex-shrink-0`} />}
                </DropdownButtonRow>
            ))}
            {organizer.folder !== null && (
                <DropdownButtonRow type={'button'} onClick={() => organizer.onMove(null)}>
                    Take out of the folder
                </DropdownButtonRow>
            )}
            <DropdownButtonRow type={'button'} onClick={organizer.onNewFolder}>
                <FolderAddIcon css={tw`w-4 h-4 mr-2 flex-shrink-0`} />
                New folder...
            </DropdownButtonRow>
        </div>
    </DropdownMenu>
);

export default ({
    server,
    stats,
    onRefresh,
    organizer,
    players,
    className,
}: {
    server: Server;
    stats: ServerStats | undefined;
    // Who is online, when the server told.
    players?: { online: number; max: number };
    // Looks at the state of the server again, now.
    onRefresh: () => Promise<unknown>;
    organizer?: RowOrganizer;
    className?: string;
}) => {
    const theme = useThemeConfig();
    const card = theme.layout === 'grid';
    const show = theme.row;
    // The tiny size is a low tile: the name, a few words and the power buttons.
    const tiny = show.size === 'tiny';
    const [busy, setBusy] = useState<PowerSignal | null>(null);
    const [powerError, setPowerError] = useState<string | null>(null);
    const watching = useRef<Timer | null>(null);
    const isSuspended = !!stats?.isSuspended || server.status === 'suspended';

    // The state of the server after a power action is looked at every 2 seconds for a while, instead of every 30.
    const watchAfterAction = () => {
        if (watching.current) clearInterval(watching.current);
        let looks = 0;
        watching.current = setInterval(() => {
            onRefresh();
            if (++looks >= 12 && watching.current) {
                clearInterval(watching.current);
                watching.current = null;
            }
        }, 2000);
    };

    useEffect(
        () => () => {
            if (watching.current) clearInterval(watching.current);
        },
        []
    );

    const power = (signal: PowerSignal) => {
        setPowerError(null);
        setBusy(signal);

        sendPowerAction(server.uuid, signal)
            .then(() => {
                onRefresh();
                watchAfterAction();
            })
            .catch((error) => {
                setPowerError(httpErrorToHuman(error));
                setTimeout(() => setPowerError(null), 6000);
            })
            .then(() => setBusy(null));
    };

    // A faint logo of the software behind the card, only for servers that can be reached.
    const software = useServerSoftware(server.uuid, !isSuspended && !server.isNodeUnderMaintenance && !server.status);
    const [logoFailed, setLogoFailed] = useState(false);
    const banner = bannerFor(theme.banners, server.eggId, software);
    const logo =
        !banner && software && software !== 'VANILLA' && !logoFailed ? iconFor(software as SoftwareType) : null;

    const alarms = { cpu: false, memory: false, disk: false };
    if (stats) {
        alarms.cpu = server.limits.cpu === 0 ? false : stats.cpuUsagePercent >= server.limits.cpu * 0.9;
        alarms.memory = isAlarmState(stats.memoryUsageInBytes, server.limits.memory);
        alarms.disk = server.limits.disk === 0 ? false : isAlarmState(stats.diskUsageInBytes, server.limits.disk);
    }

    const diskLimit = server.limits.disk !== 0 ? bytesToString(mbToBytes(server.limits.disk)) : 'Unlimited';
    const memoryLimit = server.limits.memory !== 0 ? bytesToString(mbToBytes(server.limits.memory)) : 'Unlimited';
    const cpuLimit = server.limits.cpu !== 0 ? server.limits.cpu + ' %' : 'Unlimited';

    const percent = (value: number, limit: number) => (limit > 0 ? Math.min(100, (value / limit) * 100) : 0);
    // A domain when the server has one, else the default allocation.
    const address = primaryAddress(server) ?? '';

    // Buttons only for a server that can be reached: not suspended, not on a node in maintenance, not installing or transferring.
    const controllable =
        !!stats && !isSuspended && !server.isNodeUnderMaintenance && !server.status && !server.isTransferring;
    const powerActions = controllable ? (
        <PowerActions server={server} status={stats?.status} busy={busy} error={powerError} onAction={power} />
    ) : null;

    const badge = (text: string, style: TwStyle) => (
        <span css={[tw`rounded-full px-3 py-1 text-xs font-medium border`, style]}>{text}</span>
    );

    return (
        <StatusIndicatorBox
            as={Link}
            to={`/server/${server.id}`}
            draggable={false}
            className={classNames('group server-row hover-card', className)}
            $status={stats?.status}
            style={{ isolation: 'isolate', overflow: 'hidden' }}
        >
            {banner && (
                <>
                    <img
                        src={banner}
                        alt={''}
                        aria-hidden
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            zIndex: -2,
                            pointerEvents: 'none',
                        }}
                    />
                    <div
                        aria-hidden
                        style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: -1,
                            pointerEvents: 'none',
                            background: `linear-gradient(90deg, rgb(var(--c-white) / ${
                                (theme.banners.dim + 25) / 100
                            }), rgb(var(--c-white) / ${theme.banners.dim / 100}))`,
                        }}
                    />
                </>
            )}
            {logo && (
                <img
                    src={logo}
                    alt={''}
                    aria-hidden
                    onError={() => setLogoFailed(true)}
                    style={{
                        position: 'absolute',
                        right: '46%',
                        top: '50%',
                        height: '170%',
                        transform: 'translateY(-50%)',
                        opacity: 0.08,
                        zIndex: -1,
                        pointerEvents: 'none',
                    }}
                />
            )}
            <div
                css={
                    card
                        ? tw`flex items-center col-span-12 min-w-0`
                        : tw`flex items-center col-span-12 sm:col-span-6 lg:col-span-5 min-w-0`
                }
            >
                <div className={'row-icon icon mr-4 !w-12 !h-12 flex-shrink-0'}>
                    <FontAwesomeIcon icon={faServer} />
                </div>
                <div css={tw`min-w-0`}>
                    <div css={tw`flex items-center gap-1 min-w-0`}>
                        <p css={tw`text-base font-semibold text-neutral-50 truncate`}>{server.name}</p>
                        {organizer && (
                            <>
                                <button
                                    type={'button'}
                                    title={organizer.starred ? 'Remove the star' : 'Star this server'}
                                    aria-label={`${organizer.starred ? 'Unstar' : 'Star'} ${server.name}`}
                                    aria-pressed={organizer.starred}
                                    className={classNames(
                                        'row-organize rounded-md p-1 transition-opacity focus-visible:opacity-100',
                                        organizer.starred
                                            ? 'is-set text-amber-500'
                                            : 'text-neutral-400 opacity-0 hover:text-amber-500 group-hover:opacity-100'
                                    )}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        organizer.onToggleStar();
                                    }}
                                >
                                    {organizer.starred ? (
                                        <StarSolid className={'h-4 w-4'} />
                                    ) : (
                                        <StarIcon className={'h-4 w-4'} />
                                    )}
                                </button>
                                <FolderMenu organizer={organizer} name={server.name} />
                                <RealmButton server={server} />
                            </>
                        )}
                    </div>
                    {(server.split.partOf || server.split.parts > 0) && (
                        <p
                            css={tw`mt-1 inline-flex max-w-full items-center gap-1 rounded-full border border-primary-600/40 bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700`}
                            title={'A server whose memory, disk and CPU are shared, see Split in the server menu'}
                        >
                            <ScaleIcon css={tw`h-3.5 w-3.5 flex-shrink-0`} />
                            <span css={tw`truncate`}>
                                {server.split.partOf
                                    ? `Split from ${server.split.partOf.name}`
                                    : `Split into ${server.split.parts + 1} servers`}
                            </span>
                        </p>
                    )}
                    {server.box && (
                        <p
                            css={tw`mt-1 mr-1 inline-flex max-w-full items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700`}
                            title={`This server was made in the box ${server.box.name}, it shares the resources of the box`}
                        >
                            <CubeIcon css={tw`h-3.5 w-3.5 flex-shrink-0`} />
                            <span css={tw`truncate`}>Box: {server.box.name}</span>
                        </p>
                    )}
                    {address && show.address && (
                        <p css={tw`text-xs font-mono text-neutral-400 truncate mt-0.5`}>
                            <Sensitive>{address}</Sensitive>
                        </p>
                    )}
                    {!!server.description && show.description && (
                        <p className={'row-desc'} css={tw`text-sm text-neutral-400 truncate mt-0.5`}>
                            {server.description}
                        </p>
                    )}
                </div>
            </div>
            <div
                className={'row-metrics'}
                style={tiny ? { display: 'none' } : undefined}
                css={
                    show.metricStyle === 'chips'
                        ? card
                            ? tw`hidden sm:flex flex-wrap col-span-12 gap-2 pr-4`
                            : tw`hidden sm:flex flex-wrap col-span-12 sm:col-span-6 lg:col-span-7 items-center justify-end gap-2 pr-4`
                        : card
                        ? tw`hidden sm:grid col-span-12 grid-cols-2 gap-x-4 gap-y-3 pr-4`
                        : tw`hidden sm:flex col-span-12 sm:col-span-6 lg:col-span-7 items-center justify-end gap-6 pr-4`
                }
            >
                {!stats || isSuspended || server.isNodeUnderMaintenance ? (
                    isSuspended ? (
                        badge(
                            server.status === 'suspended' ? 'Suspended' : 'Connection Error',
                            tw`bg-red-50 text-red-700 border-red-200`
                        )
                    ) : server.isNodeUnderMaintenance ? (
                        badge('Under Maintenance', tw`bg-yellow-50 text-yellow-700 border-yellow-200`)
                    ) : server.isTransferring || server.status ? (
                        badge(
                            server.isTransferring
                                ? 'Transferring'
                                : server.status === 'installing'
                                ? 'Installing'
                                : server.status === 'restoring_backup'
                                ? 'Restoring Backup'
                                : 'Unavailable',
                            tw`bg-neutral-600 text-neutral-200 border-neutral-500`
                        )
                    ) : (
                        <Spinner size={'small'} isBlue />
                    )
                ) : (
                    <>
                        {show.metrics.includes('players') && !players && !card && (
                            <div css={tw`w-32 hidden lg:block`} aria-hidden />
                        )}
                        {show.metrics.map((id) => {
                            switch (id) {
                                case 'players':
                                    return players ? (
                                        <Metric
                                            key={id}
                                            card={card}
                                            label={'Players'}
                                            value={`${players.online}/${players.max || '?'}`}
                                            limit={
                                                players.online === 1 ? '1 player online' : `${players.online} online`
                                            }
                                            alarm={players.max > 0 && players.online >= players.max}
                                            ratio={percent(players.online, players.max)}
                                        />
                                    ) : null;
                                case 'cpu':
                                    return (
                                        <Metric
                                            key={id}
                                            card={card}
                                            label={'CPU'}
                                            value={`${stats.cpuUsagePercent.toFixed(1)}%`}
                                            limit={cpuLimit}
                                            alarm={alarms.cpu}
                                            ratio={percent(stats.cpuUsagePercent, server.limits.cpu)}
                                        />
                                    );
                                case 'memory':
                                    return (
                                        <Metric
                                            key={id}
                                            card={card}
                                            label={'Memory'}
                                            value={bytesToString(stats.memoryUsageInBytes)}
                                            limit={memoryLimit}
                                            alarm={alarms.memory}
                                            ratio={percent(stats.memoryUsageInBytes, mbToBytes(server.limits.memory))}
                                        />
                                    );
                                case 'disk':
                                    return (
                                        <Metric
                                            key={id}
                                            card={card}
                                            label={'Disk'}
                                            value={bytesToString(stats.diskUsageInBytes)}
                                            limit={diskLimit}
                                            alarm={alarms.disk}
                                            ratio={percent(stats.diskUsageInBytes, mbToBytes(server.limits.disk))}
                                        />
                                    );
                                case 'uptime':
                                    return (
                                        <Metric
                                            key={id}
                                            card={card}
                                            label={'Uptime'}
                                            value={stats.uptime > 0 ? uptimeText(stats.uptime) : '-'}
                                            limit={stats.uptime > 0 ? 'since the last start' : 'not running'}
                                        />
                                    );
                                case 'network':
                                    return (
                                        <Metric
                                            key={id}
                                            card={card}
                                            label={'Network'}
                                            value={bytesToString(stats.networkRxInBytes + stats.networkTxInBytes)}
                                            limit={`in ${bytesToString(stats.networkRxInBytes)} / out ${bytesToString(
                                                stats.networkTxInBytes
                                            )}`}
                                        />
                                    );
                                default:
                                    return null;
                            }
                        })}
                    </>
                )}
                {!card && powerActions}
            </div>
            {tiny && (
                <div css={tw`flex flex-shrink-0 items-center gap-2 pr-3`}>
                    {players && (
                        <span title={'Players online'} css={tw`text-2xs font-semibold text-neutral-300`}>
                            {players.online}/{players.max || '?'}
                        </span>
                    )}
                    {powerActions ?? (
                        <span css={tw`text-2xs text-neutral-400`}>
                            {isSuspended
                                ? 'Suspended'
                                : server.isNodeUnderMaintenance
                                ? 'Maintenance'
                                : server.status
                                ? 'Busy'
                                : '...'}
                        </span>
                    )}
                </div>
            )}
            {!tiny && powerActions && (
                <div
                    css={card ? tw`col-span-12 flex justify-end pr-4` : tw`sm:hidden col-span-12 flex justify-end pr-4`}
                >
                    {powerActions}
                </div>
            )}
            <div className={classNames('status-bar', { running: stats?.status === 'running' })} />
        </StatusIndicatorBox>
    );
};

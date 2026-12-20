import React, { useState } from 'react';
import classNames from 'classnames';
import { CheckIcon, PlusIcon } from '@heroicons/react/solid';
import { httpErrorToHuman } from '@/api/http';
import { setInRealms, useRealms } from '@/api/realms';
import { Server } from '@/api/server/getServer';

/**
 * "Add to Realms" of a server on the dashboard, a click adds it or takes it out again. Everybody who can open the server has
 * their own list. The button sits inside the link of the server row, so its click must not follow that link.
 */
export default ({ server }: { server: Server }) => {
    const { data } = useRealms();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const added = !!data?.servers.includes(server.uuid);

    if (!data) return null;

    return (
        <button
            type={'button'}
            title={error || (added ? 'Remove from your Realms' : 'Add to your Realms in Minecraft')}
            aria-label={`${added ? 'Remove from Realms:' : 'Add to Realms:'} ${server.name}`}
            aria-pressed={added}
            disabled={busy}
            className={classNames(
                'ml-1 inline-flex flex-shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-2xs font-semibold transition-colors disabled:opacity-50',
                error
                    ? 'border-red-500 text-red-600'
                    : added
                    ? 'border-primary-600/40 bg-primary-50 text-primary-700'
                    : 'border-neutral-500 text-neutral-400 hover:border-primary-600 hover:text-neutral-50'
            )}
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setBusy(true);
                setError(null);
                setInRealms(server.uuid, !added)
                    .catch((e) => setError(httpErrorToHuman(e)))
                    .then(() => setBusy(false));
            }}
        >
            {added ? <CheckIcon className={'h-3 w-3'} /> : <PlusIcon className={'h-3 w-3'} />}
            {error ? 'Failed, try again' : added ? 'Realms' : 'Add to Realms'}
        </button>
    );
};

import React, { useState } from 'react';
import tw from 'twin.macro';
import { format } from 'date-fns';
import { DesktopComputerIcon } from '@heroicons/react/solid';
import PageContentBlock from '@/components/elements/PageContentBlock';
import PageHeader from '@/components/elements/PageHeader';
import SectionCard from '@/components/elements/SectionCard';
import GreyRowBox from '@/components/elements/GreyRowBox';
import Button from '@/components/elements/Button';
import { httpErrorToHuman } from '@/api/http';
import { revokeSession, useRealms } from '@/api/realms';

/** Account > Realms: the games signed in to this account. */
export default () => {
    const { data, error } = useRealms();
    const [failed, setFailed] = useState<string | null>(null);
    const problem = failed || (error ? httpErrorToHuman(error) : null);

    return (
        <PageContentBlock title={'Realms'}>
            <div css={tw`mt-6`}>
                <PageHeader title={'Realms'} subtitle={'Games that can see and start your servers'} />
            </div>
            {problem && <p css={tw`mb-4 text-sm text-red-600`}>{problem}</p>}
            <SectionCard
                icon={<DesktopComputerIcon className={'h-5 w-5'} />}
                title={'Signed in games'}
                description={
                    'Add servers with "Add to Realms" on the dashboard. Sign a game in from the Realms menu of the mod.'
                }
                className={'mb-10'}
            >
                {!data?.sessions.length ? (
                    <p css={tw`text-center text-sm`}>{data ? 'No game is signed in.' : 'Loading...'}</p>
                ) : (
                    data.sessions.map((session) => (
                        <GreyRowBox key={session.id} css={tw`bg-neutral-600 flex items-center mb-2`}>
                            <div css={tw`flex-1 min-w-0`}>
                                <p css={tw`text-sm truncate`}>{session.name}</p>
                                <p css={tw`text-2xs text-neutral-300`}>
                                    {session.ip} · signed in {format(new Date(session.created_at), 'MMM do yyyy')}
                                    {session.last_used_at &&
                                        ` · last used ${format(new Date(session.last_used_at), 'MMM do HH:mm')}`}
                                </p>
                            </div>
                            <Button
                                size={'xsmall'}
                                color={'red'}
                                isSecondary
                                onClick={() => revokeSession(session.id).catch((e) => setFailed(httpErrorToHuman(e)))}
                            >
                                Sign out
                            </Button>
                        </GreyRowBox>
                    ))
                )}
            </SectionCard>
        </PageContentBlock>
    );
};

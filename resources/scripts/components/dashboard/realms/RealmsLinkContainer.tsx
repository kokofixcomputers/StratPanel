import React, { useEffect, useState } from 'react';
import tw from 'twin.macro';
import { useLocation } from 'react-router-dom';
import PageContentBlock from '@/components/elements/PageContentBlock';
import Input from '@/components/elements/Input';
import Button from '@/components/elements/Button';
import { httpErrorToHuman } from '@/api/http';
import { decideDevice, getDevice } from '@/api/realms';

/** The page a game sends a person to, to let it into their account. Nothing is approved without a click here. */
export default () => {
    const { search } = useLocation();
    const [code, setCode] = useState((new URLSearchParams(search).get('code') || '').toUpperCase());
    const [device, setDevice] = useState<{ client: string; ip: string | null } | null>(null);
    const [done, setDone] = useState<'approved' | 'denied' | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const look = (value: string) => {
        setError(null);
        getDevice(value)
            .then(setDevice)
            .catch((e) => setError(httpErrorToHuman(e)));
    };

    useEffect(() => {
        if (code) look(code);
    }, []);

    const decide = (approve: boolean) => {
        setBusy(true);
        setError(null);
        decideDevice(code, approve)
            .then(() => setDone(approve ? 'approved' : 'denied'))
            .catch((e) => setError(httpErrorToHuman(e)))
            .then(() => setBusy(false));
    };

    return (
        <PageContentBlock title={'Sign in a game'}>
            <div css={tw`mx-auto mt-10 max-w-md rounded-xl border border-neutral-500 bg-neutral-700 p-6 text-center`}>
                <h1 css={tw`text-2xl font-semibold text-neutral-50`}>Stratosphere Realms</h1>
                {done ? (
                    <p css={tw`mt-4 text-neutral-200`}>
                        {done === 'approved'
                            ? 'Signed in. You can close this page and go back to the game.'
                            : 'Refused. The game was not let in.'}
                    </p>
                ) : device ? (
                    <>
                        <p css={tw`mt-4 text-sm text-neutral-300`}>
                            <strong>{device.client}</strong> {device.ip && `(${device.ip})`} wants to see your Realms
                            servers and start, stop and restart them. Only approve if your game shows this code:
                        </p>
                        <p css={tw`my-4 font-mono text-3xl tracking-widest text-neutral-50`}>{code}</p>
                        <div css={tw`flex justify-center gap-3`}>
                            <Button isSecondary color={'red'} disabled={busy} onClick={() => decide(false)}>
                                Refuse
                            </Button>
                            <Button color={'green'} disabled={busy} onClick={() => decide(true)}>
                                Approve
                            </Button>
                        </div>
                    </>
                ) : (
                    <form
                        css={tw`mt-4`}
                        onSubmit={(e) => {
                            e.preventDefault();
                            look(code);
                        }}
                    >
                        <p css={tw`mb-3 text-sm text-neutral-300`}>Enter the code your game shows.</p>
                        <Input
                            value={code}
                            maxLength={9}
                            aria-label={'Code'}
                            placeholder={'ABCD-2345'}
                            onChange={(e) => setCode(e.currentTarget.value.toUpperCase())}
                        />
                        <Button css={tw`mt-3`} type={'submit'} disabled={code.length < 8}>
                            Continue
                        </Button>
                    </form>
                )}
                {error && <p css={tw`mt-3 text-sm text-red-600`}>{error}</p>}
            </div>
        </PageContentBlock>
    );
};

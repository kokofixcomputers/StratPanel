import React from 'react';
import { Redirect, Route, RouteProps } from 'react-router';
import { useStoreState } from '@/state/hooks';
import { rememberRealmsLink } from '@/lib/realmsLink';

export default ({ children, ...props }: Omit<RouteProps, 'render'>) => {
    const isAuthenticated = useStoreState((state) => !!state.user.data?.uuid);

    return (
        <Route
            {...props}
            render={({ location }) => {
                if (isAuthenticated) return children;
                rememberRealmsLink(location);

                return <Redirect to={{ pathname: '/auth/login', state: { from: location } }} />;
            }}
        />
    );
};

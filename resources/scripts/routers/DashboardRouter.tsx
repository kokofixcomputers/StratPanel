import React, { useEffect } from 'react';
import { NavLink, Route, Switch } from 'react-router-dom';
import NavigationBar from '@/components/NavigationBar';
import CreateServerContainer from '@/components/dashboard/CreateServerContainer';
import BoxesContainer from '@/components/dashboard/boxes/BoxesContainer';
import BoxContainer from '@/components/dashboard/boxes/BoxContainer';
import StoreContainer from '@/components/dashboard/store/StoreContainer';
import CartContainer from '@/components/dashboard/store/CartContainer';
import StoreReturnContainer from '@/components/dashboard/store/StoreReturnContainer';
import DashboardContainer from '@/components/dashboard/DashboardContainer';
import { NotFound } from '@/components/elements/ScreenBlock';
import TransitionRouter from '@/TransitionRouter';
import SubNavigation from '@/components/elements/SubNavigation';
import { useHistory, useLocation } from 'react-router';
import { takeRealmsLink } from '@/lib/realmsLink';
import Spinner from '@/components/elements/Spinner';
import routes from '@/routers/routes';
import AccountSidebar from '@/components/dashboard/AccountSidebar';
import Announcements from '@/components/dashboard/Announcements';
import LinkCards from '@/components/dashboard/LinkCards';
import DashboardSidebar, { useDashboardSidebarOn } from '@/components/dashboard/DashboardSidebar';

export default () => {
    const location = useLocation();
    const isAccount = location.pathname.startsWith('/account');
    // Outside of servers and of the account pages, a sidebar if the theme has one.
    const sidebarOn = useDashboardSidebarOn();
    const side = !isAccount && sidebarOn;
    const history = useHistory();

    // Back to approving a game, when the person had to sign in first.
    useEffect(() => {
        const link = takeRealmsLink();
        if (link && location.pathname === '/') history.replace(link);
    }, []);

    return (
        <>
            <NavigationBar />
            {isAccount && (
                <SubNavigation className={'app-subnav lg:hidden'}>
                    <div>
                        {routes.account
                            .filter((route) => !!route.name)
                            .map(({ path, name, exact = false }) => (
                                <NavLink key={path} to={`/account/${path}`.replace('//', '/')} exact={exact}>
                                    {name}
                                </NavLink>
                            ))}
                    </div>
                </SubNavigation>
            )}
            <div className={isAccount || side ? 'lg:flex' : undefined}>
                {isAccount && <AccountSidebar />}
                {side && <DashboardSidebar />}
                <div className={isAccount || side ? 'min-w-0 flex-1 lg:px-4' : undefined}>
                    {isAccount && (
                        <div className={'mx-auto mt-6 w-full max-w-[var(--page-max,1280px)] px-4 empty:hidden sm:px-6'}>
                            <Announcements place={'account'} className={'mb-6'} />
                            <LinkCards place={'account'} position={'top'} className={'mb-6'} />
                        </div>
                    )}
                    <TransitionRouter>
                        <React.Suspense fallback={<Spinner centered />}>
                            <Switch location={location}>
                                <Route path={'/'} exact>
                                    <DashboardContainer />
                                </Route>
                                <Route path={'/create'} exact>
                                    <CreateServerContainer />
                                </Route>
                                <Route path={'/boxes'} exact>
                                    <BoxesContainer />
                                </Route>
                                <Route path={'/boxes/:id'} exact>
                                    <BoxContainer />
                                </Route>
                                <Route path={'/store'} exact>
                                    <StoreContainer />
                                </Route>
                                <Route path={'/store/cart'} exact>
                                    <CartContainer />
                                </Route>
                                <Route path={'/store/return'} exact>
                                    <StoreReturnContainer />
                                </Route>
                                {routes.account.map(({ path, component: Component }) => (
                                    <Route key={path} path={`/account/${path}`.replace('//', '/')} exact>
                                        <Component />
                                    </Route>
                                ))}
                                <Route path={'*'}>
                                    <NotFound />
                                </Route>
                            </Switch>
                        </React.Suspense>
                    </TransitionRouter>
                    {isAccount && (
                        <div className={'mx-auto mb-6 w-full max-w-[var(--page-max,1280px)] px-4 empty:hidden sm:px-6'}>
                            <LinkCards place={'account'} position={'bottom'} />
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

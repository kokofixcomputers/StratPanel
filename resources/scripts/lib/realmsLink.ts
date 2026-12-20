/**
 * Signing in reloads the page and lands on "/", which would lose the address of the approval page a game sent the person to.
 * It is kept for the tab until they are in.
 */
const KEY = 'realms:link';
const PATH = '/account/realms/link';

export const rememberRealmsLink = ({ pathname, search }: { pathname: string; search: string }): void => {
    if (pathname === PATH) sessionStorage.setItem(KEY, pathname + search);
};

export const takeRealmsLink = (): string | null => {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);

    return path && path.startsWith(PATH) ? path : null;
};

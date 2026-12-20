import useSWR, { mutate } from 'swr';
import http from '@/api/http';

export interface RealmSession {
    id: number;
    name: string;
    ip: string | null;
    created_at: string;
    last_used_at: string | null;
}

export interface Realms {
    // The uuids of the servers in the Realms menu of this account: added by them.
    servers: string[];
    sessions: RealmSession[];
}

const key = '/api/client/realms';

export const useRealms = () => useSWR<Realms>(key, () => http.get(key).then(({ data }) => data));

export const setInRealms = async (uuid: string, added: boolean): Promise<void> => {
    await (added ? http.put(`${key}/servers/${uuid}`) : http.delete(`${key}/servers/${uuid}`));
    await mutate(key);
};

export const getDevice = (code: string): Promise<{ client: string; ip: string | null }> =>
    http.get(`${key}/device/${encodeURIComponent(code)}`).then(({ data }) => data);

export const decideDevice = async (code: string, approve: boolean): Promise<void> => {
    await http.post(`${key}/device`, { code, approve });
    await mutate(key);
};

export const revokeSession = async (id: number): Promise<void> => {
    await http.delete(`${key}/sessions/${id}`);
    await mutate(key);
};

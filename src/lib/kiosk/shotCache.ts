import { get, set, delMany } from 'idb-keyval';

// Local copies of this session's shots for composing and resume; the upload queue deletes its copy after upload.
export const saveShot = (id: string, blob: Blob) => set('shot:' + id, blob);
export const loadShot = (id: string) => get<Blob>('shot:' + id);
export const clearShots = (ids: string[]) => delMany(ids.map((id) => 'shot:' + id));

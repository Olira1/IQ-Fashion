import { appRepository, isAppData } from '../repositories/AppRepository';
export const demoDataService = {
    load() {
        return appRepository.load();
    },
    save(data) {
        appRepository.save(data);
    },
    reset() {
        return appRepository.reset();
    },
    parseSnapshot(raw) {
        try {
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object')
                return null;
            const candidate = 'data' in parsed ? parsed.data : parsed;
            return isAppData(candidate) ? candidate : null;
        }
        catch {
            return null;
        }
    },
};

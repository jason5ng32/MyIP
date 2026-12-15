// GET /api/cyberatlas/tally (all-time counts per Cyber Archetype) and POST /api/cyberatlas/tally (count one revealed archetype), from user storage; aggregate only, no sign-in.
import logger from '../server/logger.js';
import { userStorage } from '../server/db/user-storage.js';
import { isArchetypeCode, recordArchetype, sumArchetypes } from '../server/db/cyber-atlas-tally.js';

// Both handlers over one storage; requireUserStorage() runs first.
export const createCyberAtlasTallyHandlers = (storage = userStorage) => {
    const read = async (req, res) => {
        if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
        try {
            const { query } = await storage.getDb();
            res.json(await sumArchetypes(query));
        } catch (err) {
            logger.error({ err }, 'cyber atlas tally read failed');
            res.status(500).json({ error: 'Tally unavailable' });
        }
    };

    const record = async (req, res) => {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const code = req.body?.code;
        if (typeof code !== 'string' || !isArchetypeCode(code)) {
            return res.status(400).json({ error: 'Unknown archetype' });
        }
        try {
            const { query } = await storage.getDb();
            await recordArchetype(query, code);
            res.status(204).send();
        } catch (err) {
            logger.error({ err }, 'cyber atlas tally write failed');
            res.status(500).json({ error: 'Tally not saved' });
        }
    };

    return { read, record };
};

const handlers = createCyberAtlasTallyHandlers();

export default handlers.read;
export const recordCyberAtlasTally = handlers.record;

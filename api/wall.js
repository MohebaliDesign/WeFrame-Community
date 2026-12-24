import { route } from '../server/http.js';
import { readWall } from '../server/wall.js';

export default route({ GET: () => readWall() });

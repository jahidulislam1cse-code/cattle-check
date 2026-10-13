// Vercel function entry. HTTP routing and MVC modules live in backend/.
import app from '../backend/src/app'

export default { fetch: app.fetch }

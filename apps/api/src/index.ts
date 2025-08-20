import cors from 'cors'
import dotenv from 'dotenv'
import express, { type Request, type Response, type NextFunction } from 'express'

dotenv.config()

const app = express()
const PORT = process.env['PORT'] ?? 3001

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.get('/api', (_req: Request, res: Response) => {
  res.json({ 
    message: 'Mini EC API',
    version: '0.1.0'
  })
})

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (process.env['NODE_ENV'] === 'development') {
    // eslint-disable-next-line no-console
    console.error(err.stack)
  }
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: process.env['NODE_ENV'] === 'development' ? err.message : undefined
  })
})

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not Found' })
})

app.listen(PORT, () => {
  if (process.env['NODE_ENV'] !== 'test') {
    // eslint-disable-next-line no-console
    console.log(`🚀 Server is running on http://localhost:${PORT}`)
    // eslint-disable-next-line no-console
    console.log(`📡 Health check: http://localhost:${PORT}/health`)
  }
})
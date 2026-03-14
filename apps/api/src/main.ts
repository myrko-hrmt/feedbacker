import 'dotenv/config'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { AppModule } from './app.module'

async function bootstrap() {
  const adapter = new FastifyAdapter()
  const fastify = adapter.getInstance()
  const allowedOrigin = process.env.WEB_URL ?? 'http://localhost:3000'

  // Set CORS headers on the raw Node response for EVERY request.
  // This covers both Fastify-handled routes and Better Auth's
  // toNodeHandler which writes directly to the raw response.
  fastify.addHook('onRequest', (request, reply, done) => {
    const rawRes = reply.raw
    rawRes.setHeader('Access-Control-Allow-Origin', allowedOrigin)
    rawRes.setHeader('Access-Control-Allow-Credentials', 'true')
    rawRes.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
    rawRes.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')

    if (request.method === 'OPTIONS') {
      rawRes.writeHead(204)
      rawRes.end()
      return
    }

    console.log(`[REQ] ${request.method} ${request.url}`)
    done()
  })

  fastify.addHook('onSend', (request, reply, payload, done) => {
    if (reply.statusCode >= 400) {
      console.log(`[RES] ${request.method} ${request.url} → ${reply.statusCode}`, payload)
    } else {
      console.log(`[RES] ${request.method} ${request.url} → ${reply.statusCode}`)
    }
    done()
  })

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    adapter,
    { bodyParser: false },
  )
  app.setGlobalPrefix('api')

  const config = new DocumentBuilder()
    .setTitle('FeedbackLoop API')
    .setVersion('1.0')
    .addBearerAuth()
    .build()
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config))

  await app.listen(process.env.PORT ?? 3001, '0.0.0.0')
}
bootstrap()

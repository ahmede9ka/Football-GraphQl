const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');
const { createServer } = require('http');
const { WebSocketServer } = require('ws');
const { useServer } = require('graphql-ws/lib/use/ws');
const { makeExecutableSchema } = require('@graphql-tools/schema');
const { GraphQLError } = require('graphql');
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const sequelize = require('../config/database');
const typeDefs = require('./schema/typeDefs');
const resolvers = require('./resolvers');
const { getUser } = require('./middleware/auth');

async function start() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  const app = express();
  const httpServer = createServer(app);

  // Build executable schema (needed for subscriptions)
  const schema = makeExecutableSchema({ typeDefs, resolvers });

  // WebSocket server for subscriptions
  const wsServer = new WebSocketServer({ server: httpServer, path: '/graphql' });
  const serverCleanup = useServer({
    schema,
    context: async (ctx) => {
      const token = ctx.connectionParams?.authorization || '';
      const user = await getUser(token);
      if (!user) throw new Error('Not authenticated');
      return { user };
    },
  }, wsServer);

  // Operations allowed without any token
  const PUBLIC_OPERATIONS = new Set(['Login', 'Register', 'ClientToken', 'IntrospectionQuery']);

  // Plugin: require a valid token (user or client) for every operation
  const requireTokenPlugin = {
    async requestDidStart() {
      return {
        async didResolveOperation({ request, contextValue }) {
          if (contextValue.user) return; // authenticated (user or client token)
          if (PUBLIC_OPERATIONS.has(request.operationName)) return;
          throw new GraphQLError('Not authenticated. Please provide a valid token.', {
            extensions: { code: 'UNAUTHENTICATED' },
          });
        },
      };
    },
  };

  // Apollo Server
  const server = new ApolloServer({
    schema,
    plugins: [
      requireTokenPlugin,
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },
    ],
  });

  await server.start();

  app.use(
    '/graphql',
    cors({ origin: '*' }),
    bodyParser.json(),
    expressMiddleware(server, {
      context: async ({ req }) => {
        const token = req.headers.authorization || '';
        const user = await getUser(token);
        return { user };
      },
    })
  );

  // Sync database
  await sequelize.sync({ alter: true });
  console.log('📦 Database connected & synced');

  const PORT = process.env.PORT || 4000;
  httpServer.listen(PORT, () => {
    console.log(`\n🚀 Server ready at http://localhost:${PORT}/graphql`);
    console.log(`📡 Subscriptions at ws://localhost:${PORT}/graphql`);
    console.log('\n📖 Open Apollo Sandbox: https://studio.apollographql.com/sandbox/explorer');
    console.log('   Set endpoint to: http://localhost:4000/graphql\n');
  });
}

start().catch(console.error);

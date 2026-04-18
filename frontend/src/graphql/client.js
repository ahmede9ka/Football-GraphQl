import { ApolloClient, InMemoryCache, createHttpLink, split } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';

const httpLink = createHttpLink({ uri: 'http://localhost:4000/graphql' });

const authLink = setContext((_, { headers }) => {
  // User token takes priority; fall back to the bootstrapped client token
  const token = localStorage.getItem('token') || localStorage.getItem('clientToken');
  return { headers: { ...headers, authorization: token ? `Bearer ${token}` : '' } };
});

const wsLink = new GraphQLWsLink(createClient({
  url: 'ws://localhost:4000/graphql',
  connectionParams: () => {
    const token = localStorage.getItem('token') || localStorage.getItem('clientToken');
    return { authorization: token ? `Bearer ${token}` : '' };
  },
}));

const splitLink = split(
  ({ query }) => {
    const def = getMainDefinition(query);
    return def.kind === 'OperationDefinition' && def.operation === 'subscription';
  },
  wsLink,
  authLink.concat(httpLink),
);

const client = new ApolloClient({ link: splitLink, cache: new InMemoryCache() });

export default client;

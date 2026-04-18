import React from 'react';
import ReactDOM from 'react-dom/client';
import { ApolloProvider } from '@apollo/client';
import { BrowserRouter } from 'react-router-dom';
import client from './graphql/client';
import App from './App';
import './index.css';

const CLIENT_ID = import.meta.env.VITE_CLIENT_ID || 'football-app';
const CLIENT_SECRET = import.meta.env.VITE_CLIENT_SECRET || 's3cr3t-k3y-2024';
const GQL_URL = 'http://localhost:4000/graphql';

function isTokenExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 < Date.now() + 60_000; // treat as expired 1 min early
  } catch {
    return true;
  }
}

async function fetchClientToken() {
  const res = await fetch(GQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      operationName: 'ClientToken',
      query: `mutation ClientToken($clientId: String!, $clientSecret: String!) {
        clientToken(clientId: $clientId, clientSecret: $clientSecret)
      }`,
      variables: { clientId: CLIENT_ID, clientSecret: CLIENT_SECRET },
    }),
  });
  const { data } = await res.json();
  if (data?.clientToken) {
    localStorage.setItem('clientToken', data.clientToken);
  }
}

async function bootstrap() {
  const existing = localStorage.getItem('clientToken');
  if (!existing || isTokenExpired(existing)) {
    try {
      await fetchClientToken();
    } catch (err) {
      console.warn('[bootstrap] Could not fetch client token:', err.message);
    }
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  root.render(
    <ApolloProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ApolloProvider>
  );
}

bootstrap();

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@atlaskit/css-reset';
import './styles/tokens.css';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

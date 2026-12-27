import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './tailwind.css';

document.documentElement.classList.toggle('dark', localStorage.getItem('theme') === 'dark');
ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);

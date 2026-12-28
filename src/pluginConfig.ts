import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-sos-weather',
    version: '0.2.3',
    icon: '🌦️',
    title: 'SOS International Weather Monitor',
    description: 'Weather monitoring for SOS International',
    author: 'SOS International',
    repository: 'https://github.com/JonasLMG/windy-plugin-template',
    desktopUI: 'rhpane',
    mobileUI: 'fullscreen',
    routerPath: '/sos-weather',
    private: true,
};

export default config;

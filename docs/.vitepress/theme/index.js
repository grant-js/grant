import { h } from 'vue';
import DefaultTheme from 'vitepress/theme';
import { useData, useRoute } from 'vitepress';
import codeblocksFold from 'vitepress-plugin-codeblocks-fold';
import 'vitepress-plugin-codeblocks-fold/style/index.css';
import './custom.css';

import ApiConfig from './components/ApiConfig.vue';
import ApiTryIt from './components/ApiTryIt.vue';
import BeautifulMermaid from './components/BeautifulMermaid.vue';
import FlowSelector from './components/FlowSelector.vue';
import GrantLogo from './components/GrantLogo.vue';
import OAuthCallback from './components/OAuthCallback.vue';

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'nav-bar-title-before': () => h(GrantLogo),
    }),
  enhanceApp({ app }) {
    app.component('ApiConfig', ApiConfig);
    app.component('ApiTryIt', ApiTryIt);
    app.component('BeautifulMermaid', BeautifulMermaid);
    app.component('FlowSelector', FlowSelector);
    app.component('OAuthCallback', OAuthCallback);
  },
  setup() {
    const { frontmatter } = useData();
    const route = useRoute();
    codeblocksFold({ route, frontmatter }, false);
  },
};

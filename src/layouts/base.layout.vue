<script lang="ts" setup>
import { NIcon } from 'naive-ui';

import { RouterLink } from 'vue-router';
import { Home2, Menu2 } from '@vicons/tabler';
import { IconArrowUpRight } from '@tabler/icons-vue';

import { storeToRefs } from 'pinia';
import MenuLayout from '../components/MenuLayout.vue';
import NavbarButtons from '../components/NavbarButtons.vue';
import DartMark from '../components/DartMark.vue';
import { useStyleStore } from '@/stores/style.store';
import { config } from '@/config';
import type { ToolCategory } from '@/tools/tools.types';
import { useToolStore } from '@/tools/tools.store';
import CollapsibleToolMenu from '@/components/CollapsibleToolMenu.vue';

const styleStore = useStyleStore();
const version = config.app.version;
const commitSha = config.app.lastCommitSha.slice(0, 7);
const sourceUrl = 'https://github.com/dartbrowser/dart-browser-tools';

const { t } = useI18n();

const toolStore = useToolStore();
const { favoriteTools, toolsByCategory } = storeToRefs(toolStore);

const tools = computed<ToolCategory[]>(() => [
  ...(favoriteTools.value.length > 0 ? [{ name: t('tools.categories.favorite-tools'), components: favoriteTools.value }] : []),
  ...toolsByCategory.value,
]);
</script>

<template>
  <MenuLayout class="menu-layout" :class="{ isSmallScreen: styleStore.isSmallScreen }">
    <template #sider>
      <RouterLink to="/" class="brand" aria-label="Dart Browser Tools home">
        <span class="brand-tile"><DartMark :size="17" /></span>
        <span class="brand-text">
          <span class="brand-name">Dart <em>Tools</em></span>
          <span class="brand-sub">{{ $t('home.subtitle') }}</span>
        </span>
      </RouterLink>

      <div class="sider-content">
        <div v-if="styleStore.isSmallScreen" flex flex-col items-center>
          <locale-selector w="90%" />

          <div flex justify-center>
            <NavbarButtons />
          </div>
        </div>

        <CollapsibleToolMenu :tools-by-category="tools" />

        <div class="footer">
          <div class="footer-line">
            Dart Browser Tools
            <c-link target="_blank" rel="noopener" :href="sourceUrl">
              v{{ version }}
            </c-link>
            <template v-if="commitSha && commitSha.length > 0">
              &middot;
              <c-link target="_blank" rel="noopener" :href="`${sourceUrl}/commit/${commitSha}`">
                {{ commitSha }}
              </c-link>
            </template>
          </div>
          <div class="footer-line">
            {{ $t('home.footer.basedOn') }}
            <c-link target="_blank" rel="noopener" href="https://github.com/CorentinTh/it-tools">
              IT-Tools
            </c-link>
            {{ $t('home.footer.by') }} Corentin Thomasset.
          </div>
          <div class="footer-line">
            <c-link target="_blank" rel="noopener" :href="`${sourceUrl}/blob/main/LICENSE`">
              GPL-3.0
            </c-link>
            &middot;
            <c-link target="_blank" rel="noopener" :href="sourceUrl">
              {{ $t('home.footer.source') }}
            </c-link>
            &middot;
            <a class="plain-link" href="/privacy.html">{{ $t('home.footer.privacy') }}</a>
          </div>
          <div class="footer-line">
            &copy; {{ new Date().getFullYear() }} Dart Browser
          </div>
        </div>
      </div>
    </template>

    <template #content>
      <div class="topbar">
        <c-button
          circle
          variant="text"
          :aria-label="$t('home.toggleMenu')"
          @click="styleStore.isMenuCollapsed = !styleStore.isMenuCollapsed"
        >
          <NIcon size="24" :component="Menu2" />
        </c-button>

        <c-tooltip :tooltip="$t('home.home')" position="bottom">
          <c-button to="/" circle variant="text" :aria-label="$t('home.home')">
            <NIcon size="24" :component="Home2" />
          </c-button>
        </c-tooltip>

        <c-tooltip :tooltip="$t('home.uiLib')" position="bottom">
          <c-button v-if="config.app.env === 'development'" to="/c-lib" circle variant="text" :aria-label="$t('home.uiLib')">
            <icon-mdi:brush-variant text-20px />
          </c-button>
        </c-tooltip>

        <command-palette />

        <locale-selector v-if="!styleStore.isSmallScreen" />

        <div>
          <NavbarButtons v-if="!styleStore.isSmallScreen" />
        </div>

        <a class="browser-pill" href="/browser.html" :aria-label="$t('home.browserPill.label')">
          <span class="browser-pill-mark"><DartMark :size="13" /></span>
          <span v-if="!styleStore.isSmallScreen">{{ $t('home.browserPill.text') }}</span>
          <span v-else>Q1 2027</span>
          <NIcon :component="IconArrowUpRight" size="15" />
        </a>
      </div>
      <slot />
    </template>
  </MenuLayout>
</template>

<style lang="less" scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.browser-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px 0 6px;
  border-radius: 999px;
  background: var(--black);
  color: var(--paper);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  text-decoration: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.12) inset, 0 8px 20px -10px rgba(0, 0, 0, 0.5);
  transition: background-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    box-shadow: 0 1px 0 rgba(255, 255, 255, 0.12) inset, 0 14px 30px -12px rgba(0, 0, 0, 0.55);
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.browser-pill-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
}

:global(html.dark) .browser-pill-mark {
  background: rgba(0, 0, 0, 0.1);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 22px 18px 18px;
  color: var(--ink);
  text-decoration: none;
  border-bottom: 1px solid var(--line);
}

.brand-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--black);
  color: var(--paper);
  flex: none;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand-name {
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: -0.03em;

  em {
    font-weight: 500;
    color: var(--ink-2);
  }
}

.brand-sub {
  margin-top: 3px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--ink-3);
}

.footer {
  margin-top: 20px;
  padding: 20px 14px;
  font-size: 12.5px;
  line-height: 1.55;
  text-align: center;
  color: var(--ink-3);
}

.footer-line + .footer-line {
  margin-top: 4px;
}

.plain-link {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  text-decoration-color: var(--line-2);

  &:hover {
    color: var(--accent);
  }
}

.sider-content {
  padding-top: 6px;
  padding-bottom: 120px;
}
</style>

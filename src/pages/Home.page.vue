<script setup lang="ts">
import {
  IconArrowRight,
  IconCloudOff,
  IconDragDrop,
  IconSearch,
  IconSourceCode,
  IconUserOff,
  IconWifiOff,
  IconX,
} from '@tabler/icons-vue';
import { useHead } from '@vueuse/head';
import { computed, ref } from 'vue';
import Fuse from 'fuse.js';
import Draggable from 'vuedraggable';
import ToolCard from '../components/ToolCard.vue';
import DartMark from '../components/DartMark.vue';
import { useToolStore } from '@/tools/tools.store';
import type { ToolWithCategory } from '@/tools/tools.types';

const toolStore = useToolStore();
const router = useRouter();
const { t } = useI18n();

useHead({ title: 'Dart Browser Tools: free developer tools that run in your browser' });

const toolCount = computed(() => toolStore.tools.length);
const isNarrow = useMediaQuery('(max-width: 560px)');

// --- favourites (drag to reorder) -------------------------------------------
const favoriteTools = computed(() => toolStore.favoriteTools);
function onUpdateFavoriteTools() {
  toolStore.updateFavoriteTools(favoriteTools.value);
}

// --- search -----------------------------------------------------------------
const query = ref('');
const searchInput = ref<HTMLInputElement>();
const fuse = computed(() => new Fuse(toolStore.tools, {
  keys: [{ name: 'name', weight: 2 }, 'description', 'keywords', 'category'],
  threshold: 0.3,
  ignoreLocation: true,
}));
const searchResults = computed<ToolWithCategory[]>(() => {
  const value = query.value.trim();
  return value ? fuse.value.search(value).map(({ item }) => item) : [];
});

function openFirstResult() {
  const [first] = searchResults.value;
  if (first) {
    router.push(first.path);
  }
}

function clearSearch() {
  query.value = '';
  searchInput.value?.focus();
}

// "/" focuses the search box, as on most tool sites.
useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  const isTyping = target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
  if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    searchInput.value?.focus();
  }
});

// --- quick picks --------------------------------------------------------------
const quickPaths = ['/json-prettify', '/base64-string-converter', '/jwt-parser', '/uuid-generator', '/hash-text', '/regex-tester', '/qrcode-generator', '/date-converter'];
const quickTools = computed(() => quickPaths
  .map(path => toolStore.tools.find(tool => tool.path === path))
  .filter(Boolean) as ToolWithCategory[]);

// --- categories ---------------------------------------------------------------
const activeCategory = ref<string | null>(null);
const categories = computed(() => toolStore.toolsByCategory.map(({ name, components }) => ({ name, count: components.length })));
const visibleCategories = computed(() => toolStore.toolsByCategory.filter(({ name }) => !activeCategory.value || activeCategory.value === name));

function selectCategory(name: string | null) {
  activeCategory.value = name;
}

const promises = computed(() => [
  { icon: IconCloudOff, title: t('home.promise.noUploads.title'), text: t('home.promise.noUploads.text') },
  { icon: IconUserOff, title: t('home.promise.noAccount.title'), text: t('home.promise.noAccount.text') },
  { icon: IconWifiOff, title: t('home.promise.offline.title'), text: t('home.promise.offline.text') },
  { icon: IconSourceCode, title: t('home.promise.openSource.title'), text: t('home.promise.openSource.text') },
]);
</script>

<template>
  <div class="home">
    <!-- hero ------------------------------------------------------------------>
    <section class="hero" aria-labelledby="home-title">
      <div class="hero-copy">
        <div class="hero-eyebrow dart-caps">
          <span class="dart-led" aria-hidden="true" />
          <span class="eyebrow-brand">{{ $t('home.hero.eyebrowBrand') }} &middot;</span>
          <span>{{ $t('home.hero.eyebrow') }}</span>
        </div>

        <h1 id="home-title" class="hero-title">
          {{ $t('home.hero.titleA') }}<br>
          <em>{{ $t('home.hero.titleB') }}</em>
        </h1>

        <p class="hero-lede">
          {{ $t('home.hero.lede', { count: toolCount }) }}
        </p>

        <form class="search" role="search" @submit.prevent="openFirstResult">
          <label for="tool-search" class="sr-only">{{ $t('home.search.label') }}</label>
          <n-icon class="search-icon" size="22" :component="IconSearch" aria-hidden="true" />
          <input
            id="tool-search"
            ref="searchInput"
            v-model="query"
            type="search"
            autocomplete="off"
            spellcheck="false"
            :placeholder="isNarrow ? $t('home.search.placeholderShort', { count: toolCount }) : $t('home.search.placeholder', { count: toolCount })"
            aria-controls="tool-results"
          >
          <button v-if="query" type="button" class="search-clear" :aria-label="$t('home.search.clear')" @click="clearSearch">
            <n-icon size="18" :component="IconX" />
          </button>
          <kbd v-else class="search-kbd" aria-hidden="true">/</kbd>
        </form>

        <div class="quick" :aria-label="$t('home.quick.label')">
          <span class="dart-caps quick-label">{{ $t('home.quick.label') }}</span>
          <router-link v-for="tool in quickTools" :key="tool.path" :to="tool.path" class="quick-chip">
            {{ tool.name }}
          </router-link>
        </div>
      </div>

      <div class="wave" aria-hidden="true">
        <i />
      </div>
      <svg class="fx-defs" aria-hidden="true" focusable="false">
        <filter id="wet" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.022 0.006" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="150" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </section>

    <!-- search results --------------------------------------------------------->
    <section v-if="query.trim()" id="tool-results" class="block" aria-live="polite">
      <div class="block-head">
        <h2 class="block-title">
          {{ $t('home.search.results', { count: searchResults.length, query: query.trim() }, searchResults.length) }}
        </h2>
        <button type="button" class="text-button" @click="clearSearch">
          {{ $t('home.search.clear') }}
        </button>
      </div>
      <div v-if="searchResults.length" class="tool-grid">
        <ToolCard v-for="tool in searchResults" :key="tool.path" :tool="tool" />
      </div>
      <p v-else class="empty">
        {{ $t('home.search.empty') }}
      </p>
    </section>

    <template v-else>
      <!-- promises ------------------------------------------------------------>
      <section class="promises" :aria-label="$t('home.promise.label')">
        <div v-for="promise in promises" :key="promise.title" class="promise">
          <n-icon class="promise-icon" size="22" :component="promise.icon" aria-hidden="true" />
          <h2 class="promise-title">
            {{ promise.title }}
          </h2>
          <p class="promise-text">
            {{ promise.text }}
          </p>
        </div>
      </section>

      <!-- favourites ---------------------------------------------------------->
      <transition name="height">
        <section v-if="toolStore.favoriteTools.length > 0" class="block">
          <div class="block-head">
            <h2 class="block-title">
              {{ $t('home.categories.favoriteTools') }}
              <c-tooltip :tooltip="$t('home.categories.favoritesDndToolTip')">
                <n-icon :component="IconDragDrop" size="18" class="block-hint" />
              </c-tooltip>
            </h2>
          </div>
          <Draggable
            :list="favoriteTools"
            class="tool-grid"
            ghost-class="ghost-favorites-draggable"
            item-key="name"
            @end="onUpdateFavoriteTools"
          >
            <template #item="{ element: tool }">
              <ToolCard :tool="tool" />
            </template>
          </Draggable>
        </section>
      </transition>

      <!-- every tool, by category ---------------------------------------------->
      <section id="tool-results" class="block">
        <div class="block-head block-head-wrap">
          <h2 class="block-title">
            {{ $t('home.categories.allTools') }}
            <span class="block-count">{{ toolCount }}</span>
          </h2>
          <div class="chips" role="group" :aria-label="$t('home.categories.filter')">
            <button type="button" class="chip" :aria-pressed="activeCategory === null" @click="selectCategory(null)">
              {{ $t('home.categories.all') }}
            </button>
            <button
              v-for="category in categories"
              :key="category.name"
              type="button"
              class="chip"
              :aria-pressed="activeCategory === category.name"
              @click="selectCategory(category.name)"
            >
              {{ category.name }} <span class="chip-count">{{ category.count }}</span>
            </button>
          </div>
        </div>

        <div v-for="category in visibleCategories" :key="category.name" class="category">
          <h3 class="category-title">
            {{ category.name }}
            <span class="block-count">{{ category.components.length }}</span>
          </h3>
          <div class="tool-grid">
            <ToolCard v-for="tool in category.components" :key="tool.path" :tool="tool as ToolWithCategory" />
          </div>
        </div>
      </section>

      <!-- the browser --------------------------------------------------------->
      <section class="browser" aria-labelledby="browser-title">
        <div class="browser-copy">
          <div class="dart-caps browser-eyebrow">
            <span class="browser-mark"><DartMark :size="14" /></span>
            {{ $t('home.browser.eyebrow') }}
          </div>
          <h2 id="browser-title" class="browser-title">
            {{ $t('home.browser.titleA') }} <em>{{ $t('home.browser.titleB') }}</em>
          </h2>
          <p class="browser-text">
            {{ $t('home.browser.text') }}
          </p>
          <div class="browser-actions">
            <a class="btn btn-ink" href="/browser.html">
              {{ $t('home.browser.cta') }}
              <n-icon :component="IconArrowRight" size="16" />
            </a>
            <a class="btn btn-ghost" href="/private-beta.html">
              {{ $t('home.browser.beta') }}
            </a>
          </div>
        </div>
        <ul class="browser-facts">
          <li><b>{{ $t('home.browser.fact1.title') }}</b><span>{{ $t('home.browser.fact1.text') }}</span></li>
          <li><b>{{ $t('home.browser.fact2.title') }}</b><span>{{ $t('home.browser.fact2.text') }}</span></li>
          <li><b>{{ $t('home.browser.fact3.title') }}</b><span>{{ $t('home.browser.fact3.text') }}</span></li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped lang="less">
.home {
  max-width: 1240px;
  margin: 0 auto;
  padding-bottom: 40px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* hero ------------------------------------------------------------------- */
.hero {
  position: relative;
  margin-top: 22px;
  padding: clamp(40px, 7vw, 76px) clamp(18px, 4vw, 48px) clamp(44px, 6vw, 68px);
  border-radius: 28px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
  overflow: hidden;
  isolation: isolate;
}

.hero-copy {
  position: relative;
  z-index: 1;
  max-width: 820px;
  margin: 0 auto;
  text-align: center;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 14px;
  border-radius: 999px;
  background: var(--paper);
  border: 1px solid var(--line);
}

.eyebrow-brand {
  margin-right: -2px;
}

.hero-title {
  margin: 22px 0 0;
  font-family: var(--font-serif);
  font-size: clamp(40px, 6.6vw, 76px);
  font-weight: 600;
  line-height: 1.02;
  letter-spacing: -0.045em;
  color: var(--ink);

  em {
    font-weight: 500;
  }
}

.hero-lede {
  max-width: 640px;
  margin: 20px auto 0;
  font-size: clamp(16px, 1.6vw, 18.5px);
  line-height: 1.6;
  color: var(--ink-2);
}

.search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 640px;
  margin: 32px auto 0;
  padding: 0 14px 0 20px;
  height: 62px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line-2);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 18px 40px -18px rgba(0, 0, 0, 0.28);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-wash), 0 18px 40px -18px rgba(0, 0, 0, 0.28);
  }

  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: 0;
    background: transparent;
    font: inherit;
    font-size: 17px;
    color: var(--ink);

    &::placeholder {
      color: var(--ink-3);
    }

    &::-webkit-search-cancel-button {
      display: none;
    }
  }
}

.search-icon {
  color: var(--ink-3);
  flex: none;
}

.search-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--line-2);
  background: var(--paper);
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--ink-3);
}

.search-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: var(--paper-2);
  color: var(--ink-2);
  cursor: pointer;

  &:hover {
    background: var(--paper-3);
  }
}

.quick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: 720px;
  margin: 22px auto 0;
}

.quick-label {
  margin-right: 4px;
  color: #333;
}

:global(html.dark .hero .quick-label) {
  color: var(--ink-2);
}

.quick-chip {
  padding: 7px 13px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(6px);
  font-size: 14px;
  color: #1F1F1F;
  text-decoration: none;
  transition: background-color 0.2s ease, border-color 0.2s ease;

  &:hover {
    background: #fff;
    border-color: rgba(75, 85, 219, 0.45);
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

/* the wave: a pastel gradient bent by the #wet filter, as on dartbrowser.com */
.wave {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 62%;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--wave-blue);
    -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.9) 30%, rgba(0, 0, 0, 0) 58%);
    mask-image: linear-gradient(to top, #000 0%, rgba(0, 0, 0, 0.9) 30%, rgba(0, 0, 0, 0) 58%);
  }

  > i {
    position: absolute;
    inset: -60px -120px -80px -120px;
    filter: url(#wet);

    &::before {
      content: "";
      position: absolute;
      inset: 0;
      background: var(--wave-hi), var(--wave-blue);
      -webkit-mask-image: var(--wave-mask);
      mask-image: var(--wave-mask);
    }
  }
}

:global(html.dark .hero .wave) {
  opacity: 0.45;
}

.fx-defs {
  position: absolute;
  width: 0;
  height: 0;
}

/* promises --------------------------------------------------------------- */
.promises {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}

.promise {
  padding: 20px 20px 22px;
  border-radius: 20px;
  background: var(--paper-2);
  border: 1px solid var(--line);
}

.promise-icon {
  color: var(--ink);
}

.promise-title {
  margin: 12px 0 0;
  font-size: 16.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.promise-text {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--ink-2);
}

/* blocks ----------------------------------------------------------------- */
.block {
  margin-top: 48px;
}

.block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.block-head-wrap {
  flex-direction: column;
  align-items: flex-start;
}

.block-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: var(--font-serif);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 600;
  letter-spacing: -0.035em;
  color: var(--ink);
}

.block-hint {
  color: var(--ink-3);
}

.block-count {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}

.text-button {
  border: 0;
  background: none;
  padding: 0;
  font: inherit;
  font-size: 15px;
  color: var(--accent);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.empty {
  color: var(--ink-2);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 999px;
  border: 1px solid var(--line-2);
  background: var(--card);
  font: inherit;
  font-size: 14px;
  color: var(--ink);
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;

  &:hover {
    border-color: var(--ink-3);
  }

  &[aria-pressed='true'] {
    background: var(--black);
    border-color: var(--black);
    color: var(--paper);

    .chip-count {
      color: inherit;
      opacity: 0.7;
    }
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.chip-count {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-3);
}

.category + .category {
  margin-top: 30px;
}

.category-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 26px 0 12px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}

/* the browser ------------------------------------------------------------ */
.browser {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: clamp(24px, 4vw, 56px);
  align-items: center;
  margin-top: 64px;
  padding: clamp(28px, 5vw, 56px);
  border-radius: 28px;
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(220, 213, 255, 0.9) 0%, rgba(220, 213, 255, 0) 55%),
    radial-gradient(90% 80% at 0% 100%, rgba(191, 217, 255, 0.85) 0%, rgba(191, 217, 255, 0) 60%),
    radial-gradient(70% 60% at 60% 110%, rgba(255, 241, 168, 0.8) 0%, rgba(255, 241, 168, 0) 60%),
    #F3F3F3;
  border: 1px solid rgba(0, 0, 0, 0.08);
  color: #1F1F1F;
}

.browser-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #333;
}

.browser-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: #141414;
  color: #F7F7F7;
}

.browser-title {
  margin: 16px 0 0;
  font-family: var(--font-serif);
  font-size: clamp(32px, 4.4vw, 52px);
  font-weight: 600;
  line-height: 1.04;
  letter-spacing: -0.045em;

  em {
    font-weight: 500;
  }
}

.browser-text {
  margin: 16px 0 0;
  max-width: 54ch;
  font-size: 17px;
  line-height: 1.6;
  color: #3A3A3A;
}

.browser-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 26px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 20px;
  border-radius: 999px;
  font-size: 15.5px;
  font-weight: 500;
  text-decoration: none;
  transition: background-color 0.2s ease, box-shadow 0.2s ease;

  &:focus-visible {
    outline: 2px solid #4B55DB;
    outline-offset: 2px;
  }
}

.btn-ink {
  background: #141414;
  color: #F8F8F8;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.12) inset, 0 8px 20px -10px rgba(0, 0, 0, 0.5);

  &:hover {
    background: #000;
  }
}

.btn-ghost {
  background: rgba(255, 255, 255, 0.75);
  color: #1F1F1F;
  border: 1px solid rgba(0, 0, 0, 0.08);

  &:hover {
    background: #fff;
  }
}

.browser-facts {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 16px 18px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.78);
    border: 1px solid rgba(0, 0, 0, 0.06);
  }

  b {
    display: block;
    font-size: 15.5px;
    font-weight: 600;
  }

  span {
    display: block;
    margin-top: 3px;
    font-size: 14px;
    line-height: 1.5;
    color: #4A4A4A;
  }
}

/* favourites transition -------------------------------------------------- */
.height-enter-active,
.height-leave-active {
  transition: all 0.5s ease-in-out;
  overflow: hidden;
  max-height: 500px;
}

.height-enter-from,
.height-leave-to {
  max-height: 42px;
  overflow: hidden;
  opacity: 0;
  margin-bottom: 0;
}

.ghost-favorites-draggable {
  opacity: 0.4;
  background-color: #ccc;
  border: 2px dashed #666;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.2);
  transform: scale(1.1);
  animation: ghost-favorites-draggable-animation 0.2s ease-out;
}

@keyframes ghost-favorites-draggable-animation {
  0% {
    opacity: 0;
    transform: scale(0.9);
  }
  100% {
    opacity: 0.4;
    transform: scale(1.0);
  }
}

/* responsive ------------------------------------------------------------- */
@media (max-width: 1100px) {
  .promises {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .browser {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .promises {
    grid-template-columns: 1fr;
  }

  .search {
    height: 56px;
  }

  .search-kbd {
    display: none;
  }

  .eyebrow-brand {
    display: none;
  }

  .tool-grid {
    grid-template-columns: 1fr;
  }
}
</style>

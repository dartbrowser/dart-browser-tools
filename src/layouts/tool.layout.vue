<script lang="ts" setup>
import { useRoute } from 'vue-router';
import { useHead } from '@vueuse/head';
import type { HeadObject } from '@vueuse/head';

import BaseLayout from './base.layout.vue';
import FavoriteButton from '@/components/FavoriteButton.vue';
import type { Tool } from '@/tools/tools.types';
import { useToolStore } from '@/tools/tools.store';

const route = useRoute();

const head = computed<HeadObject>(() => ({
  title: `${route.meta.name} · Dart Browser Tools`,
  meta: [
    {
      name: 'description',
      content: route.meta?.description as string,
    },
    {
      name: 'keywords',
      content: ((route.meta.keywords ?? []) as string[]).join(','),
    },
  ],
}));
useHead(head);
const { t } = useI18n();

const i18nKey = computed<string>(() => route.path.trim().replace('/', ''));
const toolTitle = computed<string>(() => t(`tools.${i18nKey.value}.title`, String(route.meta.name)));
const toolDescription = computed<string>(() => t(`tools.${i18nKey.value}.description`, String(route.meta.description)));
const toolStore = useToolStore();
const toolCategory = computed<string | undefined>(() => toolStore.tools.find(({ path }) => path === route.path)?.category);
</script>

<template>
  <BaseLayout>
    <div class="tool-layout">
      <div class="tool-header">
        <div class="tool-eyebrow dart-caps">
          <span class="dart-led" aria-hidden="true" />
          <span v-if="toolCategory">{{ toolCategory }} &middot;</span>
          <span>{{ $t('toolLayout.local') }}</span>
        </div>

        <div flex flex-nowrap items-center justify-between gap-12px>
          <n-h1>
            {{ toolTitle }}
          </n-h1>

          <div>
            <FavoriteButton :tool="{ name: route.meta.name, path: route.path } as Tool" />
          </div>
        </div>

        <div class="description">
          {{ toolDescription }}
        </div>
      </div>
    </div>

    <div class="tool-content">
      <slot />
    </div>
  </BaseLayout>
</template>

<style lang="less" scoped>
.tool-content {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;

  ::v-deep(& > *) {
    flex: 0 1 600px;
  }
}

.tool-layout {
  max-width: 600px;
  margin: 0 auto;
  box-sizing: border-box;

  .tool-header {
    padding: 44px 0 34px;
    width: 100%;

    .tool-eyebrow {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
    }

    .n-h1 {
      font-family: var(--font-serif);
      font-size: clamp(32px, 5vw, 44px);
      font-weight: 600;
      letter-spacing: -0.04em;
      margin: 0;
      line-height: 1.05;
      color: var(--ink);
    }

    .description {
      margin: 14px 0 0;
      font-size: 16.5px;
      line-height: 1.55;
      color: var(--ink-2);
      max-width: 60ch;
    }
  }
}
</style>

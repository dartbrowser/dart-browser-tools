<script setup lang="ts">
import FavoriteButton from './FavoriteButton.vue';
import type { Tool } from '@/tools/tools.types';

const props = defineProps<{ tool: Tool & { category: string } }>();
const { tool } = toRefs(props);

// One pastel per category, the same "light, never text" pastels as dartbrowser.com.
const pastels = ['lav', 'sky', 'mint', 'peach', 'butter', 'rose'];
const pastel = computed(() => {
  const name = tool.value.category ?? '';
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return pastels[hash % pastels.length];
});
</script>

<template>
  <router-link :to="tool.path" class="tool-card">
    <div class="tool-card-top">
      <span class="tool-icon" :class="`is-${pastel}`">
        <n-icon size="22" :component="tool.icon" />
      </span>

      <div class="tool-card-actions">
        <span v-if="tool.isNew" class="tool-new">
          {{ $t('toolCard.new') }}
        </span>

        <FavoriteButton :tool="tool" />
      </div>
    </div>

    <div class="tool-name">
      {{ tool.name }}
    </div>

    <div class="tool-desc line-clamp-2">
      {{ tool.description }}
    </div>
  </router-link>
</template>

<style lang="less" scoped>
.tool-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px 18px 18px;
  border-radius: 16px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
  color: var(--ink);
  text-decoration: none;
  transition: border-color 0.25s ease, box-shadow 0.3s var(--ease), transform 0.3s var(--ease);

  &:hover {
    border-color: rgba(75, 85, 219, 0.45);
    box-shadow: var(--shadow-2);
    transform: translateY(-2px);
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.tool-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.tool-card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tool-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 11px;
  color: #1F1F1F;

  &.is-lav { background: var(--lav); }
  &.is-sky { background: var(--sky); }
  &.is-mint { background: var(--mint); }
  &.is-peach { background: var(--peach); }
  &.is-butter { background: var(--butter); }
  &.is-rose { background: var(--rose); }
}

:global(html.dark .tool-card .tool-icon) {
  color: #141414;
  opacity: 0.88;
}

.tool-new {
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--accent-wash);
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.tool-name {
  font-size: 16.5px;
  font-weight: 500;
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.tool-desc {
  margin-top: 5px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-2);
}
</style>

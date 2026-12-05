<script setup lang="ts">
import { useHead } from '@vueuse/head';

useHead({ title: 'About · Dart Browser Tools' });
</script>

<template>
  <div class="about">
    <div class="dart-caps about-eyebrow">
      <span class="dart-led" aria-hidden="true" />
      Dart Browser Tools
    </div>
    <c-markdown :markdown="$t('about.content')" />
  </div>
</template>

<style scoped lang="less">
.about {
  max-width: 660px;
  margin: 56px auto 80px;
  font-size: 16.5px;
  line-height: 1.65;
  color: var(--ink);

  :deep(h1) {
    font-family: var(--font-serif);
    font-size: clamp(34px, 5vw, 46px);
    font-weight: 600;
    letter-spacing: -0.04em;
    line-height: 1.05;
    margin: 14px 0 18px;
  }

  :deep(h2) {
    font-family: var(--font-serif);
    font-size: 24px;
    font-weight: 600;
    letter-spacing: -0.03em;
    margin: 36px 0 8px;
  }

  :deep(p),
  :deep(li) {
    color: var(--ink-2);
  }

  :deep(a) {
    color: var(--accent);
  }
}

.about-eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>

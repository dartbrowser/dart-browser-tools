<script setup lang="ts">
// The Dart Browser mark: a solid dart pointing up and to the right.
withDefaults(defineProps<{ size?: number }>(), { size: 20 });
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path
      d="M4.4 14.2 26.3 4.6c.95-.42 1.9.53 1.48 1.48L18.2 27.9c-.44 1-1.9.9-2.2-.15l-2.3-8.1a1.2 1.2 0 0 0-.82-.82L4.6 16.5c-1.05-.3-1.15-1.8-.2-2.3Z"
      fill="currentColor"
    />
  </svg>
</template>

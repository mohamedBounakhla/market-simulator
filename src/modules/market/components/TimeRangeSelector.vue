<template>
  <div class="time-range-selector">
    <span>Range:</span>
    <button
      v-for="range in ranges"
      :key="range.id"
      :class="{ active: selectedRange === range.id }"
      @click="selectRange(range.id)"
    >
      {{ range.label }}
    </button>
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";

interface TimeRange {
  id: string;
  label: string;
}

@Options({
  props: {
    ranges: Array,
    selectedRange: String
  },
  emits: ['rangeChanged']
})
export default class TimeRangeSelector extends Vue {
  ranges!: TimeRange[];
  selectedRange!: string;

  selectRange(rangeId: string): void {
    this.$emit('rangeChanged', rangeId);
  }
}
</script>

<style scoped lang="scss">
.time-range-selector {
  display: flex;
  align-items: center;
  gap: 8px;

  span {
    font-size: 14px;
    color: #758696;
  }
  
  button {
    padding: 6px 12px;
    background-color: #1e222d;
    color: #d9d9d9;
    border: 1px solid #2a2e39;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    transition: all 0.2s ease;

    &:hover {
      background-color: #2a2e39;
    }

    &.active {
      background-color: #2962ff;
      border-color: #2962ff;
      color: white;
    }
  }
}
</style>
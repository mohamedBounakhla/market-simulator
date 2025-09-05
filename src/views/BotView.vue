<template>
    <div class="bot-view">
        <BotDashboard />
    </div>
</template>

<script lang="ts">
import { defineComponent, ref, computed, onMounted, onUnmounted, watch } from 'vue';
import BotDashboard from '@/modules/bot/components/BotDashboard.vue';

export default defineComponent({
    name: 'BotView',
    components: {
        BotDashboard
    }
});
</script>
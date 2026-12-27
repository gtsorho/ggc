<template>
  <div class="kpi">
    <div class="kpi-body">
      <div class="kpi-head">
        <span class="kpi-icon" :style="{ background: card.bgColor, color: card.color }">
          <i class="bi" :class="card.icon || 'bi-graph-up'"></i>
        </span>
        <p class="kpi-title">{{ card.title }}</p>
      </div>
      <p class="kpi-amount"><span class="kpi-currency">GHS</span> {{ card.amount }}</p>
      <p class="kpi-comment">{{ card.comment }}</p>
    </div>
    <div class="kpi-chart">
      <LevelChart
        :innertext="card.percentage"
        :data="{
          labels: ['remaining', 'value'],
          datasets: [
            {
              backgroundColor: ['#eef1f6', card.color],
              borderWidth: 0,
              data: [100 - card.percentage, card.percentage]
            }
          ]
        }"
      ></LevelChart>
    </div>
  </div>
</template>
<script>
import LevelChart from "../components/levelchart.vue"
export default {
   components:{
    LevelChart
   },
   props:{
    card:Object
   }
};
</script>
<style scoped>
.kpi {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  height: 100%;
  padding: 1.25rem 1.25rem 1.25rem 1.4rem;
  background: var(--ggc-surface);
  border: 1px solid var(--ggc-border);
  border-radius: var(--ggc-radius-lg);
  box-shadow: var(--ggc-shadow);
  transition: transform .15s ease, box-shadow .15s ease;
}
.kpi:hover { transform: translateY(-2px); box-shadow: var(--ggc-shadow-lg); }
.kpi-body { min-width: 0; }
.kpi-head { display: flex; align-items: center; gap: .6rem; margin-bottom: .75rem; }
.kpi-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.05rem;
  flex-shrink: 0;
}
.kpi-title { margin: 0; font-size: .82rem; font-weight: 600; color: var(--ggc-text-2); }
.kpi-amount {
  margin: 0;
  font-size: clamp(1.25rem, 1rem + .9vw, 1.7rem);
  font-weight: 700;
  color: var(--ggc-text);
  letter-spacing: -.02em;
  white-space: nowrap;
}
.kpi-currency { font-size: .55em; font-weight: 600; color: var(--ggc-text-3); letter-spacing: 0; }
.kpi-comment { margin: .3rem 0 0; font-size: .78rem; color: var(--ggc-text-3); }
.kpi-chart { width: 84px; flex-shrink: 0; }
</style>

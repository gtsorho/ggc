<template>
  <div>
    <Doughnut :data="data" :options="options" :plugins="plugins" />
  </div>
</template>

<script lang="ts">
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js'
import { Doughnut } from 'vue-chartjs'

ChartJS.register(ArcElement, Tooltip, Legend)

export default {
  name: 'App',
  components: {
    Doughnut
  },
  props: {
    innertext:{
      type:Number,
    },
    data: {
        type: Object,
        required: true
      },
  },
data() {
    return {
        // data:{
        //   labels: ['shortfall', 'sold'],
        //   datasets: [
        //     {
        //       data: [20, 80]
        //     }
        //   ]
        // }, 
        options: {
        cutout:"80%",
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: {
                display: false
            }
        }
        },
        plugins: [{
        id: 'text',
        inner: this.innertext,
        beforeDraw: function(chart, a, b) {
          var width = chart.width,
            height = chart.height,
            ctx = chart.ctx;

          ctx.restore();
          var fontSize = (height / 90).toFixed(2);
          ctx.font = "600 " + fontSize + "em Inter, sans-serif";
          ctx.fillStyle = '#0f172a';
          ctx.textBaseline = "middle";
          // Read the live value from the chart data so the label updates after the API responds
          var raw = Number(chart.data.datasets[0].data[1]);
          var text = `${Number.isFinite(raw) ? Math.round(raw) : 0}%`,
            textX = Math.round((width - ctx.measureText(text).width) / 2),
            textY = height / 2;

          ctx.fillText(text, textX, textY);
          ctx.save();
        }
      }]

    }
},
}
</script>
<style scoped>
canvas{
    width:84px !important;
    height:84px !important;
}
</style>

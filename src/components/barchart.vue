<template>
  <Bar id="my-chart-id" :options="chartOptions" :data="chartData" />
</template>

<script>
import { Bar } from "vue-chartjs";
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
} from "chart.js";

ChartJS.register(
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale
);

export default {
  name: "BarChart",
  props: {
  monthlyData: {
      type: Array,
      required: true
    },
  },
  components: { Bar },
  data() {
    return {
    };
  },
  created(){
    // this.chartData.datasets[0].data = this.monthlyData
    // console.log(this.monthlyData)
  },
  computed:{
    chartData(){
      return  {
        labels: [
          "Jan",
          "Feb",
          "Mar",
          "Apr",
          "May",
          "June",
          "July",
          "Aug",
          "Sept",
          "Oct",
          "Nov",
          "Dec",

        ],
        datasets: [
          {
            data: this.monthlyData,
            label: "Total",
            backgroundColor: "#233083",
            hoverBackgroundColor: "#f5b40a",
            barThickness: 14,
            borderRadius: 500,
            borderSkipped: false,
          },
          {
            data: Array.from({ length: 12 }, () => Math.max(...this.monthlyData) +20),
            label: "Ref Max",
            backgroundColor: "#eef1f6",
            barThickness: 14,
            borderRadius: 0,
            borderSkipped: false,
          },
        ],
      }
    },
    chartOptions(){
      return {
        plugins: {
            tooltip:{
                enabled:true,
                filter: (item) => item.datasetIndex === 0,
                backgroundColor: '#0b1437',
                padding: 10,
                cornerRadius: 8
            },
          legend: {
            display: false,
          },
        },
        responsive: true,
        // Fill the parent's fixed height (Dashboard .chart-box) so it fits any screen width
        maintainAspectRatio: false,
        scales: {
          x: {
            stacked: true,
            grid: {
              display: false,
            },
            border: { display: false },
            ticks: { autoSkip: true, maxRotation: 0 },
          },
          y: {
            stacked: true,
            min: 0,
            max:Math.max(...this.monthlyData) +20,
            grid: {
              display: true,
            },
            border: { display: false },
             ticks: {
                stepSize: 20
            }
          },
        },
      }
    }
  }
};
</script>

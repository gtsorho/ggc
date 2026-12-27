<template>
	<div class="auth">
		<!-- Brand panel -->
		<section class="auth-brand">
			<div class="auth-brand-inner">
				<div class="brand-row">
					<img src="../assets/logo.png" alt="GGC logo" class="brand-mark">
					<div>
						<p class="brand-title">Greater Grace Chapel</p>
						<p class="brand-sub">Assemblies of God</p>
					</div>
				</div>
				<img class="auth-illustration" src="../assets/welcome3.svg" alt="">
				<div>
					<h2>Church management, simplified.</h2>
					<p>Track members, giving, expenses and events in one place, with a clear view of your finances.</p>
				</div>
			</div>
		</section>

		<!-- Form panel -->
		<section class="auth-form-wrap">
			<form class="auth-card" @submit.prevent="login()">
				<img src="../assets/logo1.png" alt="GGC" class="auth-logo">
				<h1>{{ hasAccount ? 'Welcome back' : 'Create an account' }}</h1>
				<p class="auth-lead">{{ hasAccount ? 'Sign in to continue to your dashboard.' : 'Fill in your details to get started.' }}</p>

				<label class="form-label" for="username">Username</label>
				<div class="input-icon">
					<i class="bi bi-person"></i>
					<input type="text" v-model.trim="creds.username" name="username" id="username" autocomplete="username"
						autocapitalize="none" autocorrect="off" spellcheck="false"
						class="form-control" placeholder="Enter your username">
				</div>

				<template v-if="!hasAccount">
					<label class="form-label" for="fullname">Full name</label>
					<input type="text" v-model="creds.fullname" name="fullname" id="fullname" class="form-control mb-3" placeholder="Full name">

					<div class="d-flex gap-3 mb-3">
						<div class="form-check">
							<input class="form-check-input" type="radio" name="inlineRadioOptions" id="inlineRadio1" value="option1">
							<label class="form-check-label" for="inlineRadio1">Male</label>
						</div>
						<div class="form-check">
							<input class="form-check-input" type="radio" name="inlineRadioOptions" id="inlineRadio2" value="option2">
							<label class="form-check-label" for="inlineRadio2">Female</label>
						</div>
					</div>

					<label class="form-label" for="email">Email</label>
					<input type="email" v-model="creds.email" name="email" id="email" class="form-control mb-3" placeholder="name@example.com">

					<label class="form-label" for="phone">Phone</label>
					<input type="text" v-model="creds.phone" name="phone" id="phone" class="form-control mb-3" placeholder="024 xxx xxxx">

					<QuestionSlide v-if="showSlide" />
				</template>

				<label class="form-label" for="password">Password</label>
				<div class="input-icon">
					<i class="bi bi-lock"></i>
					<input :type="showPassword ? 'text' : 'password'" v-model="creds.password" name="password" id="password"
						autocomplete="current-password" class="form-control has-toggle" placeholder="Enter your password">
					<button type="button" class="toggle-pw" :aria-label="showPassword ? 'Hide password' : 'Show password'" @click="showPassword = !showPassword">
						<i class="bi" :class="showPassword ? 'bi-eye-slash' : 'bi-eye'"></i>
					</button>
				</div>

				<template v-if="!hasAccount">
					<label class="form-label" for="confirmPassword">Confirm password</label>
					<input type="password" v-model="creds.confirmPassword" name="confirmPassword" id="confirmPassword"
						class="form-control mb-3" placeholder="Confirm password">
				</template>

				<div v-if="msg" class="auth-error" role="alert">
					<i class="bi bi-exclamation-circle"></i>
					<span class="text-capitalize">{{ msg }}</span>
				</div>

				<button type="submit" class="btn btn-primary w-100 auth-submit">
					Sign in <i class="bi bi-arrow-right ms-1"></i>
				</button>

				<p class="auth-foot">© {{ new Date().getFullYear() }} Greater Grace Chapel</p>
			</form>
		</section>
	</div>
</template>
<script>
import QuestionSlide from "@/components/questionSlide.vue";

import axios from 'axios'
import { loadUser, homeRoute } from '@/utils/auth'
export default {
	components: {
		QuestionSlide,
	},
	data() {
		return {
			welcome: false,
			showSlide: true,
			showPassword: false,
			hasAccount: true,
			msgColor: null,
			msg: '',
			creds: {
				username: '',
				password: ''
			}
		}
	},
	created() {
		this.welcome = true
		setInterval(() => {
			this.welcome = false
		}, 5000);
	},
	methods: {
		login() {
			axios.post('/api/users/login', this.creds,
			)
				.then((response) => {
					this.setCookie('token', response.data)
					// Officers land on Members, admins on the Dashboard
					loadUser(true).then(() => this.$router.push(homeRoute()))
				})
				.catch((error) => {
					console.log(error)
					this.msg = error.response.data
					this.msgColor = 'text-danger'
					setInterval(() => {
						this.msg = ''
						this.msgColor = null
					}, 5000);
					// console.log(error);
				});
		},
		getCookie(cname) {
			let name = cname + "=";
			let ca = document.cookie.split(';');
			for (let i = 0; i < ca.length; i++) {
				let c = ca[i];
				while (c.charAt(0) == ' ') {
					c = c.substring(1);
				}
				if (c.indexOf(name) == 0) {
					return c.substring(name.length, c.length);
				}
			}
			return "";
		},
		setCookie(cname, cvalue, exdays) {
			const d = new Date();
			d.setTime(d.getTime() + (exdays * 24 * 60 * 60 * 1000));
			let expires = "expires=" + d.toUTCString();
			document.cookie = cname + "=" + cvalue + ";" + expires + ";path=/";
		},
	},
}
</script>
<style scoped>
.auth {
	display: grid;
	grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
	min-height: 100vh;
	background: var(--ggc-bg);
}

/* Brand panel */
.auth-brand {
	position: relative;
	overflow: hidden;
	color: #fff;
	background:
		radial-gradient(600px 300px at 85% 10%, rgba(245, 180, 10, .22), transparent 70%),
		radial-gradient(500px 400px at 0% 100%, rgba(35, 48, 131, .9), transparent 70%),
		linear-gradient(160deg, var(--ggc-navy-800), var(--ggc-navy-900));
}
.auth-brand-inner {
	height: 100%;
	display: flex;
	flex-direction: column;
	justify-content: space-between;
	gap: 2rem;
	padding: 2.5rem 3rem;
	max-width: 620px;
}
.brand-row { display: flex; align-items: center; gap: .85rem; }
.brand-mark { width: 48px; height: 48px; object-fit: contain; background: #fff; border-radius: 12px; padding: 4px; }
.brand-title { margin: 0; font-weight: 700; font-size: 1rem; }
.brand-sub { margin: 0; color: rgba(255, 255, 255, .65); font-size: .8rem; }
.auth-illustration { width: 100%; max-width: 460px; max-height: 42vh; object-fit: contain; align-self: center; }
.auth-brand h2 { color: #fff; font-size: 1.75rem; font-weight: 700; margin-bottom: .5rem; letter-spacing: -.02em; }
.auth-brand p { color: rgba(255, 255, 255, .72); max-width: 440px; margin: 0; }

/* Form panel */
.auth-form-wrap {
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 2rem 1.25rem;
}
.auth-card {
	width: 100%;
	max-width: 400px;
	background: var(--ggc-surface);
	border: 1px solid var(--ggc-border);
	border-radius: 20px;
	box-shadow: var(--ggc-shadow-lg);
	padding: 2.25rem 2rem 1.75rem;
}
.auth-logo { height: 52px; margin-bottom: 1.25rem; }
.auth-card h1 { font-size: 1.5rem; margin-bottom: .25rem; }
.auth-lead { color: var(--ggc-text-2); font-size: .9rem; margin-bottom: 1.5rem; }

.input-icon { position: relative; margin-bottom: 1rem; }
.input-icon > .bi {
	position: absolute;
	left: .85rem;
	top: 50%;
	transform: translateY(-50%);
	color: var(--ggc-text-3);
	pointer-events: none;
}
.input-icon .form-control { padding-left: 2.4rem; height: 44px; }
.input-icon .form-control.has-toggle { padding-right: 2.6rem; }
.toggle-pw {
	position: absolute;
	right: .4rem;
	top: 50%;
	transform: translateY(-50%);
	border: 0;
	background: transparent;
	color: var(--ggc-text-3);
	width: 34px;
	height: 34px;
	border-radius: 8px;
}
.toggle-pw:hover { color: var(--ggc-text); background: var(--ggc-surface-2); }

.auth-error {
	display: flex;
	align-items: center;
	gap: .5rem;
	background: var(--ggc-danger-soft);
	color: var(--ggc-danger);
	border-radius: 10px;
	padding: .6rem .8rem;
	font-size: .83rem;
	margin-bottom: 1rem;
}
.auth-submit { height: 46px; margin-top: .25rem; font-size: .92rem; }
.auth-foot { text-align: center; color: var(--ggc-text-3); font-size: .75rem; margin: 1.5rem 0 0; }

@media (max-width: 991.98px) {
	.auth { grid-template-columns: 1fr; }
	.auth-brand { display: none; }
	.auth-form-wrap {
		background:
			radial-gradient(800px 300px at 50% -80px, rgba(245, 180, 10, .18), transparent 70%),
			var(--ggc-bg);
	}
}
</style>

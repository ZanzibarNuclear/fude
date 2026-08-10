<script setup lang="ts">
import { authClient } from '~~/lib/auth-client'

const email = ref('')
const isSending = ref(false)
const message = ref<string | null>(null)
const errorMessage = ref<string | null>(null)

async function sendLink() {
  isSending.value = true
  message.value = null
  errorMessage.value = null
  const result = await authClient.signIn.magicLink({
    email: email.value.trim(),
    callbackURL: '/',
    errorCallbackURL: '/',
  })
  isSending.value = false

  if (result.error) {
    errorMessage.value =
      result.error.message ?? 'Could not send sign-in link.'
    return
  }
  message.value =
    'Check your email for a sign-in link. In local dev without Resend, check the server console.'
}
</script>

<template>
  <div class="page auth-page">
    <div class="card auth-card stack">
      <h1>書き方練習</h1>
      <p class="muted intro">
        Sign in with your email — no password. We send a one-time magic link.
      </p>
      <form class="stack" @submit.prevent="sendLink">
        <label class="field">
          Email
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            inputmode="email"
            required
            placeholder="you@example.com"
          />
        </label>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isSending || !email.trim()"
        >
          {{ isSending ? 'Sending…' : 'Send magic link' }}
        </button>
      </form>
      <p v-if="message" class="muted status">{{ message }}</p>
      <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
    </div>
    <AppFooter />
  </div>
</template>

<style scoped>
.auth-page {
  justify-content: center;
}
.auth-card {
  width: min(24rem, 100%);
  margin: 2rem auto 0;
}
.auth-card h1 {
  margin: 0;
  text-align: center;
}
.intro {
  margin: 0;
  text-align: center;
  font-size: 0.9rem;
}
.status {
  margin: 0;
  font-size: 0.9rem;
}
.error {
  margin: 0;
  color: var(--danger);
  font-size: 0.9rem;
}
</style>

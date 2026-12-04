<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkFolder>
	<template #label>{{ i18n.ts._moonEmojiManagement.tipsTitle }}</template>
	<div class="_gaps_s">
		<p>{{ i18n.ts._moonEmojiManagement.licenseRequired }}</p>
		<p>{{ i18n.ts._moonEmojiManagement.tipsIntroduction }}</p>
		<ul>
			<li>{{ i18n.ts._moonEmojiManagement.tipsCc }}</li>
			<li>{{ i18n.ts._moonEmojiManagement.tipsPd }}</li>
			<li>{{ i18n.ts._moonEmojiManagement.tipsCustom }}</li>
		</ul>
		<p>{{ i18n.ts._moonEmojiManagement.tipsExample }}</p>
	</div>
</MkFolder>
</template>

<script setup lang="ts">
import MkFolder from '@/components/MkFolder.vue';
import { i18n } from '@/i18n.js';
</script>

/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { bindThis } from '@/decorators.js';
import { MoonCalendarExportService } from '@/moon-archive/MoonCalendarExportService.js';
import { QueueLoggerService } from '../QueueLoggerService.js';
import type Logger from '@/logger.js';

@Injectable()
export class MoonArchiveRemindersProcessorService {
	private logger: Logger;

	constructor(
		private moonCalendarExportService: MoonCalendarExportService,
		private queueLoggerService: QueueLoggerService,
	) {
		this.logger = this.queueLoggerService.logger.createSubLogger('moon-archive-reminders');
	}

	@bindThis
	public async process(): Promise<void> {
		this.logger.debug('Checking MoonArchive schedule and birthday reminders...');
		const res = await this.moonCalendarExportService.runReminderTick();
		if (res.scheduleSent > 0 || res.birthdaySent > 0) {
			this.logger.succ(`MoonArchive reminders sent: schedules=${res.scheduleSent}, birthdays=${res.birthdaySent}`);
		}
	}
}

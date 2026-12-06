/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';
import { MoonSession } from './MoonSession.js';

@Entity('moon_session_schedule')
export class MoonSessionSchedule {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_session_schedule' })
	public id: string;

	@Index('IDX_moon_session_schedule_sessionId')
	@Column(id())
	public sessionId: MoonSession['id'];

	@ManyToOne(() => MoonSession, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'sessionId', foreignKeyConstraintName: 'FK_moon_session_schedule_session' })
	public session: MoonSession | null;

	@Index('IDX_moon_session_schedule_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_session_schedule_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 128, nullable: true })
	public label: string | null;

	@Index('IDX_moon_session_schedule_startAt')
	@Column('timestamp with time zone')
	public startAt: Date;

	@Column('timestamp with time zone', { nullable: true })
	public endAt: Date | null;

	@Column('boolean', { default: false })
	public allDay: boolean;

	@Column('integer', { array: true, default: () => "'{}'::integer[]" })
	public remindMinutesBefore: number[];

	@Column('integer', { array: true, default: () => "'{}'::integer[]" })
	public remindedOffsets: number[];
}

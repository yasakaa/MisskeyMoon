/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';
import { MiClip } from '@/models/Clip.js';
import type { MoonArchiveVisibility } from './MoonCalendar.js';

@Entity('moon_report_template')
export class MoonReportTemplate {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_report_template' })
	public id: string;

	@Index('IDX_moon_report_template_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_report_template_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 128 })
	public name: string;

	@Column('varchar', { length: 128, default: '' })
	public defaultSystem: string;

	@Column('text')
	public formatTemplate: string;

	@Column('jsonb', { default: [] })
	public defaultRoles: string[];

	@Column('varchar', { length: 16, default: 'local' })
	public defaultVisibility: MoonArchiveVisibility;

	@Column({ ...id(), nullable: true })
	public defaultClipId: MiClip['id'] | null;

	@ManyToOne(() => MiClip, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'defaultClipId', foreignKeyConstraintName: 'FK_moon_report_template_clip' })
	public defaultClip: MiClip | null;

	@Column('boolean', { default: false })
	public isDefault: boolean;

	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone')
	public updatedAt: Date;
}

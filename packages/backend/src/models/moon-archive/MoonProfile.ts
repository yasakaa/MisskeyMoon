/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, JoinColumn, ManyToOne, OneToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import type { MoonArchiveVisibility } from './MoonCalendar.js';
import type { MoonExternalUrl } from './MoonSession.js';

export type MoonProfileSectionLayout = 'full' | 'half';
export type MoonArchiveColorMode = 'site' | 'accent' | 'full';
export type MoonArchiveLayoutPreset = 'standard' | 'editorial' | 'minimal';

export type MoonArchiveThemeConfig = {
	colorMode: MoonArchiveColorMode;
	layoutPreset: MoonArchiveLayoutPreset;
	themeName: string | null;
	base: 'light' | 'dark' | null;
	accent: string | null;
	bg: string | null;
	panel: string | null;
	fg: string | null;
	divider: string | null;
};

export type MoonProfileSection = {
	id: string;
	title: string;
	body: string;
	defaultOpen: boolean;
	layout: MoonProfileSectionLayout;
};

@Entity('moon_profile')
export class MoonProfile {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_profile' })
	public userId: MiUser['id'];

	@OneToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_profile_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 16, default: 'public' })
	public visibility: MoonArchiveVisibility;

	@Column('varchar', { length: 128, nullable: true })
	public displayTitle: string | null;

	@Column('varchar', { length: 256, nullable: true })
	public subtitle: string | null;

	@Column('text', { nullable: true })
	public noticeText: string | null;

	@Column({ ...id(), nullable: true })
	public bannerFileId: MiDriveFile['id'] | null;

	@ManyToOne(() => MiDriveFile, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'bannerFileId', foreignKeyConstraintName: 'FK_moon_profile_bannerFile' })
	public bannerFile: MiDriveFile | null;

	@Column('varchar', { length: 16, nullable: true })
	public accentColor: string | null;

	@Column('jsonb', { default: {} })
	public themeConfig: Partial<MoonArchiveThemeConfig>;

	@Column('jsonb', { default: [] })
	public externalLinks: MoonExternalUrl[];

	@Column('jsonb', { default: [] })
	public sections: MoonProfileSection[];

	@Column('boolean', { default: true })
	public showSnsLink: boolean;

	@Column('boolean', { default: true })
	public showCalendar: boolean;

	@Column('boolean', { default: true })
	public showCharacters: boolean;

	@Column('boolean', { default: true })
	public showSessions: boolean;

	@Column('boolean', { default: true })
	public showPlannedSessions: boolean;

	@Column('boolean', { default: true })
	public showCushions: boolean;

	@Column('boolean', { default: true })
	public showSnsProfileWidget: boolean;

	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone')
	public updatedAt: Date;
}

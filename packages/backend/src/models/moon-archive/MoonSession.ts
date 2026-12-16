/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import { MiNote } from '@/models/Note.js';
import { MiClip } from '@/models/Clip.js';
import { MoonCalendar, type MoonArchiveVisibility } from './MoonCalendar.js';

export type MoonSessionEntryType = 'memo' | 'trpg';

export type MoonSessionStatus = 'want' | 'planned' | 'ongoing' | 'done' | 'canceled';

export type MoonSessionPlayStyle = '' | 'voice' | 'semi_text' | 'text' | 'offline' | 'other';

export type MoonSessionParticipationRole = '' | 'pl' | 'gm' | 'skp' | 'spectator';

export type MoonLinkedFediUser = {
	userId?: string | null;
	acct: string;
	name?: string | null;
	avatarUrl?: string | null;
};

export type MoonSessionParticipant = {
	role: string;
	pcName: string;
	plName: string;
	user?: MoonLinkedFediUser | null;
};

export type MoonExternalUrl = {
	label: string;
	url: string;
};

@Entity('moon_session')
export class MoonSession {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_session' })
	public id: string;

	@Index('IDX_moon_session_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_session_user' })
	public user: MiUser | null;

	@Index('IDX_moon_session_calendarId')
	@Column({ ...id(), nullable: true })
	public calendarId: MoonCalendar['id'] | null;

	@ManyToOne(() => MoonCalendar, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'calendarId', foreignKeyConstraintName: 'FK_moon_session_calendar' })
	public calendar: MoonCalendar | null;

	@Column('varchar', { length: 16, default: 'local' })
	public visibility: MoonArchiveVisibility;

	@Column('varchar', { length: 16, default: 'trpg' })
	public entryType: MoonSessionEntryType;

	@Index('IDX_moon_session_status')
	@Column('varchar', { length: 16, default: 'done' })
	public status: MoonSessionStatus;

	@Column('varchar', { length: 512, nullable: true })
	public location: string | null;

	@Column('boolean', { default: false })
	public isRecurring: boolean;

	@Column('varchar', { length: 128, default: '' })
	public system: string;

	@Column('varchar', { length: 32, default: '' })
	public playStyle: MoonSessionPlayStyle;

	@Column('varchar', { length: 32, default: '' })
	public participationRole: MoonSessionParticipationRole;

	@Index('IDX_moon_session_playedAt')
	@Column('timestamp with time zone', { nullable: true })
	public playedAt: Date | null;

	@Column('timestamp with time zone', { nullable: true })
	public playedEndAt: Date | null;

	@Column('varchar', { length: 256 })
	public scenarioTitle: string;

	@Column('varchar', { length: 256, nullable: true })
	public kp: string | null;

	@Column('jsonb', { nullable: true })
	public kpUser: MoonLinkedFediUser | null;

	@Column('varchar', { length: 256, nullable: true })
	public skp: string | null;

	@Column('jsonb', { nullable: true })
	public skpUser: MoonLinkedFediUser | null;

	@Column('jsonb', { default: [] })
	public participants: MoonSessionParticipant[];

	@Column('varchar', { length: 512, nullable: true })
	public outcome: string | null;

	@Column('text', { nullable: true })
	public quote: string | null;

	@Column('text', { nullable: true })
	public comment: string | null;

	@Column('text', { nullable: true })
	public spoilerComment: string | null;

	@Column('text', { nullable: true })
	public memo: string | null;

	@Column('jsonb', { default: [] })
	public externalUrls: MoonExternalUrl[];

	@Column('varchar', { length: 16, nullable: true })
	public accentColor: string | null;

	@Column({ ...id(), nullable: true })
	public coverFileId: MiDriveFile['id'] | null;

	@ManyToOne(() => MiDriveFile, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'coverFileId', foreignKeyConstraintName: 'FK_moon_session_coverFile' })
	public coverFile: MiDriveFile | null;

	@Column('jsonb', { default: [] })
	public detailFileIds: string[];

	@Column({ ...id(), nullable: true })
	public noteId: MiNote['id'] | null;

	@ManyToOne(() => MiNote, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'noteId', foreignKeyConstraintName: 'FK_moon_session_note' })
	public note: MiNote | null;

	@Column({ ...id(), nullable: true })
	public clipId: MiClip['id'] | null;

	@ManyToOne(() => MiClip, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'clipId', foreignKeyConstraintName: 'FK_moon_session_clip' })
	public clip: MiClip | null;

	@Index('IDX_moon_session_createdAt')
	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone')
	public updatedAt: Date;
}

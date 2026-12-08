/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import type { MoonArchiveVisibility } from './MoonCalendar.js';
import type { MoonExternalUrl } from './MoonSession.js';

export type MoonCharacterStatus = 'alive' | 'lost' | 'missing' | 'retired' | 'other';

export type MoonCharacterGender =
	| ''
	| 'male'
	| 'female'
	| 'androgynous'
	| 'intersex'
	| 'agender'
	| 'unknown'
	| 'other';

export type MoonCharacterAlignment =
	| ''
	| 'lawful_good'
	| 'neutral_good'
	| 'chaotic_good'
	| 'lawful_neutral'
	| 'true_neutral'
	| 'chaotic_neutral'
	| 'lawful_evil'
	| 'neutral_evil'
	| 'chaotic_evil';

export type MoonCharacterArcanaPosition = '' | 'upright' | 'reversed';

export type MoonCharacterProfileField = {
	key: string;
	value: string;
};

@Entity('moon_character')
export class MoonCharacter {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_character' })
	public id: string;

	@Index('IDX_moon_character_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_character_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 16, default: 'local' })
	public visibility: MoonArchiveVisibility;

	@Column('varchar', { length: 128 })
	public name: string;

	@Column('varchar', { length: 128, nullable: true })
	public ruby: string | null;

	@Column('varchar', { length: 128, default: '' })
	public system: string;

	@Column('varchar', { length: 32, default: 'alive' })
	public status: MoonCharacterStatus;

	@Column('varchar', { length: 32, default: '' })
	public gender: MoonCharacterGender;

	@Column('varchar', { length: 32, nullable: true })
	public themeColor: string | null;

	@Column('varchar', { length: 256, nullable: true })
	public summary: string | null;

	@Column('varchar', { length: 32, default: '' })
	public alignment: MoonCharacterAlignment;

	@Column('varchar', { length: 32, default: '' })
	public arcana: string;

	@Column('varchar', { length: 16, default: '' })
	public arcanaPosition: MoonCharacterArcanaPosition;

	@Column('integer', { nullable: true })
	public age: number | null;

	@Column('double precision', { nullable: true })
	public heightCm: number | null;

	@Column('double precision', { nullable: true })
	public weightKg: number | null;

	@Column('integer', { nullable: true })
	public birthdayYear: number | null;

	@Column('integer', { nullable: true })
	public birthdayMonth: number | null;

	@Column('integer', { nullable: true })
	public birthdayDay: number | null;

	@Column('boolean', { default: false })
	public showBirthdayOnCalendar: boolean;

	@Column('boolean', { default: false })
	public notifyBirthday: boolean;

	@Column('jsonb', { default: [] })
	public profileFields: MoonCharacterProfileField[];

	@Column('text', { nullable: true })
	public bioMarkdown: string | null;

	@Column('varchar', { length: 256, nullable: true })
	public spoilerNotice: string | null;

	@Column('text', { nullable: true })
	public spoilerBody: string | null;

	@Column('jsonb', { default: [] })
	public externalUrls: MoonExternalUrl[];

	@Column({ ...id(), nullable: true })
	public avatarFileId: MiDriveFile['id'] | null;

	@ManyToOne(() => MiDriveFile, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'avatarFileId', foreignKeyConstraintName: 'FK_moon_character_avatarFile' })
	public avatarFile: MiDriveFile | null;

	@Column({ ...id(), nullable: true })
	public iconFileId: MiDriveFile['id'] | null;

	@ManyToOne(() => MiDriveFile, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'iconFileId', foreignKeyConstraintName: 'FK_moon_character_iconFile' })
	public iconFile: MiDriveFile | null;

	@Column('jsonb', { default: [] })
	public profileFileIds: string[];

	@Column({ ...id(), nullable: true })
	public backgroundFileId: MiDriveFile['id'] | null;

	@ManyToOne(() => MiDriveFile, { onDelete: 'SET NULL' })
	@JoinColumn({ name: 'backgroundFileId', foreignKeyConstraintName: 'FK_moon_character_backgroundFile' })
	public backgroundFile: MiDriveFile | null;

	@Column('jsonb', { default: [] })
	public detailFileIds: string[];

	@Column('jsonb', { default: [] })
	public clipIds: string[];

	@Column('text', { nullable: true })
	public memo: string | null;

	@Index('IDX_moon_character_createdAt')
	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone')
	public updatedAt: Date;
}

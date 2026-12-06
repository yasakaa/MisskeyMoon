/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MoonSession } from './MoonSession.js';
import { MoonCharacter } from './MoonCharacter.js';

@Entity('moon_session_character')
export class MoonSessionCharacter {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_session_character' })
	public sessionId: MoonSession['id'];

	@ManyToOne(() => MoonSession, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'sessionId', foreignKeyConstraintName: 'FK_moon_session_character_session' })
	public session: MoonSession | null;

	@Index('IDX_moon_session_character_characterId')
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_session_character' })
	public characterId: MoonCharacter['id'];

	@ManyToOne(() => MoonCharacter, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'characterId', foreignKeyConstraintName: 'FK_moon_session_character_character' })
	public character: MoonCharacter | null;

	@Column('varchar', { length: 64, nullable: true })
	public roleLabel: string | null;
}

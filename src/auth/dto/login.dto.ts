import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 128;

export class LoginDto {
  @ApiProperty({ example: 'tanvir.ahmed@acme-textiles.example' })
  @IsEmail()
  @MaxLength(MAX_EMAIL_LENGTH)
  email!: string;

  @ApiProperty({ example: 'ChangeMe!123', description: 'Development seed password only.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_PASSWORD_LENGTH)
  password!: string;
}

export class UserDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'ACM-0002' }) employeeCode!: string;
  @ApiProperty({ example: 'Tanvir Ahmed' }) fullName!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ enum: ['employee', 'manager'] }) role!: string;
  @ApiProperty({ nullable: true, type: String }) managerId!: string | null;
}

export class LoginResponseDto {
  @ApiProperty({ description: 'Send as `Authorization: Bearer <token>`.' }) token!: string;
  @ApiProperty({ type: UserDto }) user!: UserDto;
}

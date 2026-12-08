import { IsIn, IsString, MaxLength } from 'class-validator';

export class UploadImageDto {
  @IsString()
  @IsIn(['image/png', 'image/jpeg', 'image/webp'])
  mimeType: string;

  // Base64 is produced from a real image file selected in the browser.
  // Max 512 KiB binary; ~700 KiB encoded.
  @IsString()
  @MaxLength(700000)
  base64: string;
}

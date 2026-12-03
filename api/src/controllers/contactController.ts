// ============================================================
// このファイルの責務：お問い合わせ送信のHTTPリクエスト処理のみ
// バリデーションとメンテナンス状態の確認を行い、実際のDB保存・通知処理は
// contactService.tsに完全委譲する
// ============================================================

import { Request, Response } from 'express';
import { contactService } from '../services/contactService';
import { contactSettingService } from '../services/contactSettingService';

// バリデーション用の文字数上限
// 極端に長い入力によるメール送信エラーや表示崩れを防ぐための簡易対策
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254; // メールアドレスの実質的な上限（RFC 5321）
const MAX_MESSAGE_LENGTH = 2000;

export const contactController = {
  /**
   * POST /api/contact
   * お問い合わせの受信・送信（公開API）
   */
  async createInquiry(req: Request, res: Response) {
    try {
      // 1. お問い合わせ機能がメンテナンス中でないか確認
      const setting = await contactSettingService.getSetting();
      if (!setting.isEnabled) {
        return res.status(403).json({ error: '現在お問い合わせ機能はメンテナンス中のため、ご利用いただけません。' });
      }

      const { name, email, message } = req.body ?? {};

      // 2. バリデーションチェック（文字列であること）
      // 配列やオブジェクトなど、文字列以外が送られた場合も同じく400で返す
      if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') {
        return res.status(400).json({ error: 'すべての項目（お名前、メールアドレス、本文）を入力してください。' });
      }

      // 前後の空白を取り除いてから、以降のチェックと保存を行う
      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      const trimmedMessage = message.trim();

      // 3. バリデーションチェック（必須項目）
      if (!trimmedName || !trimmedEmail || !trimmedMessage) {
        return res.status(400).json({ error: 'すべての項目（お名前、メールアドレス、本文）を入力してください。' });
      }

      // 4. バリデーションチェック（文字数上限）
      if (trimmedName.length > MAX_NAME_LENGTH) {
        return res.status(400).json({ error: `お名前は${MAX_NAME_LENGTH}文字以内で入力してください。` });
      }

      if (trimmedEmail.length > MAX_EMAIL_LENGTH) {
        return res.status(400).json({ error: `メールアドレスは${MAX_EMAIL_LENGTH}文字以内で入力してください。` });
      }

      if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
        return res.status(400).json({ error: `本文は${MAX_MESSAGE_LENGTH}文字以内で入力してください。` });
      }

      // 5. バリデーションチェック（簡単なメールアドレス形式チェック）
      // 長さの上限チェックの後に行うことで、極端に長い文字列で正規表現が遅くなるのを防ぐ
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        return res.status(400).json({ error: 'メールアドレスの形式が正しくありません。'});
      }

      // 6. サービス層へデータを渡してDB保存＆通知処理を実行
      const newInquiry = await contactService.createInquiry({
        senderName: trimmedName,
        senderEmail: trimmedEmail,
        messageContent: trimmedMessage,
      });

      // 7. 保存されたオブジェクトとともに 201 Created を返却
      return res.status(201).json(newInquiry);
    } catch (error) {
      console.error('Contact submit error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },
};
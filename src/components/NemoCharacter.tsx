import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';

export type Expression = 'wave' | 'happy' | 'thinking' | 'celebrate';

const INK = '#3b1f1a';
const MOUTH = '#7a3b2e';
const BROW = '#1f9e86';

export default function NemoCharacter({
  size = 240,
  expression = 'wave',
}: {
  size?: number;
  expression?: Expression;
}) {
  const float = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.delay(2600),
        Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 130, useNativeDriver: true }),
      ])
    ).start();
  }, [float, blink]);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -12] });
  const armUp = expression === 'wave' || expression === 'celebrate';
  const thinking = expression === 'thinking';
  const celebrate = expression === 'celebrate';

  const eye = (cx: number) => (
    <>
      <Ellipse cx={cx + (thinking ? 4 : 0)} cy={thinking ? 97 : 100} rx="13" ry="15" fill={INK} />
      <Circle cx={cx + 4 + (thinking ? 4 : 0)} cy={thinking ? 91 : 94} r="5" fill="white" />
      <Circle cx={cx - 4 + (thinking ? 4 : 0)} cy={thinking ? 103 : 106} r="2.2" fill="white" />
    </>
  );

  const happyEye = (cx: number) => (
    <Path d={`M ${cx - 13} 104 Q ${cx} 86 ${cx + 13} 104`} stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
  );

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY }] }}>
      {/* Body */}
      <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="body" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor="#8af3da" />
            <Stop offset="1" stopColor="#2fd1b0" />
          </LinearGradient>
        </Defs>
        {/* shadow */}
        <Ellipse cx="100" cy="186" rx="52" ry="6" fill="#000" opacity={0.07} />
        {/* feet */}
        <Ellipse cx="76" cy="172" rx="15" ry="9" fill="#25c2a2" />
        <Ellipse cx="124" cy="172" rx="15" ry="9" fill="#25c2a2" />
        {/* left arm */}
        <Ellipse cx="34" cy="134" rx="10" ry="17" fill="#2fd1b0" transform="rotate(20 34 134)" />
        {/* right arm */}
        {armUp ? (
          <Ellipse cx="168" cy="92" rx="10" ry="21" fill="#2fd1b0" transform="rotate(25 168 92)" />
        ) : (
          <Ellipse cx="166" cy="134" rx="10" ry="17" fill="#2fd1b0" transform="rotate(-20 166 134)" />
        )}
        {/* main body */}
        <Ellipse cx="100" cy="112" rx="72" ry="64" fill="url(#body)" />
        {/* glossy highlight */}
        <Ellipse cx="66" cy="68" rx="22" ry="9" fill="white" opacity={0.55} transform="rotate(-28 66 68)" />
        <Ellipse cx="46" cy="92" rx="5" ry="9" fill="white" opacity={0.45} transform="rotate(-20 46 92)" />
        {/* cheeks */}
        <Ellipse cx="58" cy="126" rx="13" ry="9" fill="#ff9fa8" opacity={0.85} />
        <Ellipse cx="142" cy="126" rx="13" ry="9" fill="#ff9fa8" opacity={0.85} />
        {/* eyebrows */}
        {!celebrate && (
          <>
            <Path d="M 66 82 Q 73 77 80 81" stroke={BROW} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <Path
              d={thinking ? 'M 120 72 Q 128 66 136 72' : 'M 120 81 Q 127 77 134 82'}
              stroke={BROW}
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}
        {/* mouth */}
        {celebrate ? (
          <Path d="M 86 126 Q 100 154 114 126 Z" fill={MOUTH} />
        ) : thinking ? (
          <Path d="M 93 134 Q 101 131 109 135" stroke={MOUTH} strokeWidth="3" fill="none" strokeLinecap="round" />
        ) : (
          <Path d="M 90 131 Q 100 141 110 131" stroke={MOUTH} strokeWidth="3" fill="none" strokeLinecap="round" />
        )}
        {/* sparkle lines */}
        {(expression === 'wave' || celebrate) && (
          <>
            <Path d="M 176 48 L 182 36" stroke="#ffd24d" strokeWidth="4" strokeLinecap="round" />
            <Path d="M 188 60 L 198 52" stroke="#ffd24d" strokeWidth="4" strokeLinecap="round" />
            <Path d="M 164 40 L 164 28" stroke="#ffd24d" strokeWidth="4" strokeLinecap="round" />
          </>
        )}
      </Svg>

      {/* Eyes (blink) */}
      <Animated.View style={{ position: 'absolute', width: size, height: size, transform: [{ scaleY: blink }] }}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          {celebrate ? (
            <>
              {happyEye(78)}
              {happyEye(122)}
            </>
          ) : (
            <>
              {eye(78)}
              {eye(122)}
            </>
          )}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}